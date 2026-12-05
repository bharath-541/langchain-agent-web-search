"""Contract tests exercise actual tools and SSE, with HTTP/model boundaries replaced."""
import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient
from typing import Callable

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from langgraph.errors import GraphRecursionError

from backend.config import Settings
from backend.firecrawl import FirecrawlClient, FirecrawlError, public_url
from backend.main import ResearchRequest, app
from backend.research import ResearchContext, build_agent, research


class FunctionModel(BaseChatModel):
    respond: Callable

    @property
    def _llm_type(self):
        return "scout-test"

    def bind_tools(self, tools, **kwargs):
        return self.bind(tools=tools)

    def _generate(self, messages, stop=None, run_manager=None, tools=(), **kwargs):
        message = self.respond(messages, tools)
        return ChatResult(generations=[ChatGeneration(message=message)])


@pytest.mark.parametrize('url', [
    'file:///etc/passwd', 'http://127.0.0.1', 'https://localhost',
    'https://169.254.169.254', 'http://10.0.0.1', 'https://a.local',
    'https://user:password@example.org', 'https://example.org:3000',
    'javascript:alert(1)',
])
def test_private_and_unsafe_urls_rejected(url):
    with pytest.raises(FirecrawlError):
        public_url(url)


def test_public_url_removes_fragment():
    assert public_url('https://docs.firecrawl.dev/features/search#response') == 'https://docs.firecrawl.dev/features/search'


@pytest.mark.asyncio
async def test_firecrawl_v2_contract_and_filters():
    requests = []
    def handle(request):
        requests.append(request)
        if request.url.path.endswith('/search'):
            return httpx.Response(200, json={'success': True, 'data': {'web': [{'url': 'https://example.org', 'title': 'Study'}]}})
        return httpx.Response(200, json={'success': True, 'data': {'markdown': 'Original content', 'metadata': {'statusCode': 200}}})
    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http:
        client = FirecrawlClient('test-firecrawl-key', http)
        results = await client.search('a research topic', focus='academic', recency='week')
        assert results[0]['title'] == 'Study'
        payload = json.loads(requests[0].content)
        assert requests[0].url.path == '/v2/search'
        assert payload['sources'] == ['web']
        assert payload['tbs'] == 'qdr:w'
        assert 'arxiv.org' in payload['includeDomains']
        assert requests[0].headers['Authorization'] == 'Bearer test-firecrawl-key'
        page = await client.scrape('https://example.org')
        assert page['markdown'] == 'Original content'
        assert requests[1].url.path == '/v2/scrape'
        assert json.loads(requests[1].content)['formats'] == ['markdown']


@pytest.mark.asyncio
async def test_provider_errors_never_expose_secrets():
    async with httpx.AsyncClient(transport=httpx.MockTransport(
        lambda r: httpx.Response(401, json={'error': 'leaked-key-do-not-show'})
    )) as http:
        with pytest.raises(FirecrawlError, match='API key is invalid') as error:
            await FirecrawlClient('private-key', http).search('topic')
        assert 'leaked-key-do-not-show' not in str(error.value)
        assert 'private-key' not in str(error.value)


@pytest.mark.asyncio
async def test_sources_deduplicate_and_drop_private_urls():
    async with httpx.AsyncClient() as http:
        ctx = ResearchContext(FirecrawlClient('test', http), asyncio.Queue())
        assert ctx.add_source({'url': 'https://example.org', 'title': 'A'})['id'] == 1
        assert ctx.add_source({'url': 'https://example.org/', 'title': 'B'})['id'] == 1
        assert ctx.add_source({'url': 'http://127.0.0.1'}) is None
        assert len(ctx.sources) == 1


@pytest.mark.asyncio
async def test_agent_calls_real_read_tool_and_streams_cited_result():
    model_calls = 0
    http_calls = []
    def model_fn(messages, tools):
        nonlocal model_calls
        model_calls += 1
        if model_calls == 1:
            assert {tool.name for tool in tools} == {'search_web', 'read_web_page'}
            return AIMessage(content='', tool_calls=[
                {'name': 'read_web_page', 'args': {'url': 'https://example.org/study'}, 'id': 'read-1'}
            ])
        assert 'verified page body' in str(messages)
        return AIMessage(content='A verified finding [1](https://example.org/study).')
    def handle(request):
        http_calls.append(request.url.path)
        if request.url.path.endswith('/search'):
            return httpx.Response(200, json={'success': True, 'data': {'web': [{'title': 'Study', 'url': 'https://example.org/study', 'description': 'A finding'}]}})
        return httpx.Response(200, json={'success': True, 'data': {'markdown': 'verified page body'}})
    queue = asyncio.Queue()
    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http:
        await research(Settings(groq_api_key='test', firecrawl_api_key='test'), ResearchRequest(query='What is the finding?', mode='quick'), queue, model=FunctionModel(respond=model_fn), http_client=http)
    events = []
    while not queue.empty():
        events.append(queue.get_nowait())
    assert events[-1] is None
    result = next(e for e in events if e and e['type'] == 'result')
    assert result['answer'] == 'A verified finding [1](https://example.org/study).'
    assert result['sources'][0]['read'] is True
    assert http_calls == ['/v2/search', '/v2/scrape']
    assert any(e and e.get('label') == 'Source read' for e in events)


@pytest.mark.asyncio
async def test_unknown_page_cannot_be_scraped_by_agent():
    calls = 0
    def model_fn(messages, tools):
        nonlocal calls
        calls += 1
        if calls == 1:
            return AIMessage(content='', tool_calls=[
                {'name': 'read_web_page', 'args': {'url': 'https://unknown.org'}, 'id': 'x'}
            ])
        assert 'Read rejected' in str(messages)
        return AIMessage(content='I could not read that undiscovered page.')
    async with httpx.AsyncClient(transport=httpx.MockTransport(lambda _: pytest.fail('Undiscovered URLs must never reach Firecrawl'))) as http:
        context = ResearchContext(FirecrawlClient('test', http), asyncio.Queue())
        agent = build_agent(FunctionModel(respond=model_fn), context)
        await agent.ainvoke({'messages': [('human', 'Read unknown page')]})
        assert context.calls == 0


@pytest.mark.asyncio
async def test_empty_search_does_not_invent_answer():
    queue = asyncio.Queue()
    async with httpx.AsyncClient(transport=httpx.MockTransport(lambda _: httpx.Response(200, json={'success': True, 'data': {'web': []}}))) as http:
        await research(Settings(), ResearchRequest(query='Obscure query'), queue, http_client=http)
    events = []
    while not queue.empty(): events.append(queue.get_nowait())
    assert any(e and e['type'] == 'error' and 'No matching sources' in e['message'] for e in events)
    assert not any(e and e['type'] == 'result' for e in events)


def test_api_never_returns_credentials_and_requires_token(monkeypatch):
    monkeypatch.setattr(Settings, 'from_env', lambda: Settings(groq_api_key='secret-groq', firecrawl_api_key='secret-firecrawl'))
    with TestClient(app) as client:
        config = client.get('/api/config')
        assert config.status_code == 200
        assert 'secret-groq' not in config.text and 'secret-firecrawl' not in config.text
        assert config.json()['groq_configured'] is True
        assert client.post('/api/research', json={'query': 'A question'}).status_code == 403


def test_missing_config_and_invalid_requests(monkeypatch):
    monkeypatch.setattr(Settings, 'from_env', lambda: Settings())
    with TestClient(app) as client:
        token = client.get('/api/config').json()['session_token']
        headers = {'X-Scout-Token': token}
        assert client.post('/api/research', headers=headers, json={'query': '   '}).status_code == 422
        assert client.post('/api/research', headers=headers, json={'query': 'Question', 'mode': 'unlimited'}).status_code == 422
        response = client.post('/api/research', headers=headers, json={'query': 'A real question'})
        assert response.status_code == 503
        assert 'FIRECRAWL_API_KEY' in response.json()['detail']


def test_sse_api_contract(monkeypatch):
    import backend.main as api
    async def fake_research(settings, request, queue):
        await queue.put({'type': 'result', 'answer': 'Answer', 'sources': [], 'model': 'test', 'elapsed': 1})
        await queue.put(None)
    monkeypatch.setattr(api, 'research', fake_research)
    monkeypatch.setattr(Settings, 'from_env', lambda: Settings(groq_api_key='test', firecrawl_api_key='test'))
    with TestClient(app) as client:
        headers = {'X-Scout-Token': client.get('/api/config').json()['session_token']}
        response = client.post('/api/research', headers=headers, json={'query': 'A question'})
        assert response.status_code == 200
        assert response.headers['content-type'].startswith('text/event-stream')
        assert json.loads(response.text.removeprefix('data: ').strip())['answer'] == 'Answer'


@pytest.mark.asyncio
async def test_model_tool_failure_recovers_from_collected_evidence():
    model_calls = 0
    def model_fn(messages, tools):
        nonlocal model_calls
        model_calls += 1
        if model_calls == 1:
            return AIMessage(content='', tool_calls=[
                {'name': 'read_web_page', 'args': {'url': 'https://example.org/study'}, 'id': 'read-recover'}
            ])
        if tools:
            raise GraphRecursionError('Agent reached its step limit')
        assert 'recovery evidence' in str(messages)
        return AIMessage(content='Recovered from real evidence [1](https://example.org/study).')
    def handle(request):
        data = {'web': [{'title': 'Study', 'url': 'https://example.org/study'}]} if request.url.path.endswith('/search') else {'markdown': 'recovery evidence'}
        return httpx.Response(200, json={'success': True, 'data': data})
    queue = asyncio.Queue()
    async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http:
        await research(Settings(), ResearchRequest(query='Recover the evidence'), queue, model=FunctionModel(respond=model_fn), http_client=http)
    events = []
    while not queue.empty(): events.append(queue.get_nowait())
    result = next(e for e in events if e and e['type'] == 'result')
    assert result['sources'][0]['read'] is True
    assert result['answer'].startswith('Recovered from real evidence')


@pytest.mark.asyncio
async def test_tool_budget_prevents_additional_provider_calls():
    async with httpx.AsyncClient(transport=httpx.MockTransport(lambda _: pytest.fail('Budget must stop HTTP calls'))) as http:
        ctx = ResearchContext(FirecrawlClient('test', http), asyncio.Queue(), budget=1, calls=1)
        assert 'budget reached' in await ctx.search('An extra search')
