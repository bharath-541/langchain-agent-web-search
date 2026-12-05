# LangChain Agent Web Search — Scout

A working research agent with a React web UI and Python API. Ask a question, watch its tool activity, inspect the sources, and save or download the answer.

Scout uses LangChain's `create_agent` with ChatGroq and two Firecrawl tools for web search and page reading.

## Run

Requires Python 3.10+ and Node.js 20.19+ (or 22.12+).

```sh
# From this directory
uv venv .venv
uv pip install --python .venv/bin/python -r requirements.txt
npm ci
cp .env.example .env  # Only on first setup; do not overwrite an existing key.
```

Set `FIRECRAWL_API_KEY` and `GROQ_API_KEY` in `.env`. The default Groq model is `openai/gpt-oss-120b`. Set `GROQ_MODEL` to use another Groq model that supports function calling. Keep both keys in the Python backend configuration.

```sh
npm run build
.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8027
```

Open **http://127.0.0.1:8027**. Port 8027 avoids the sibling apps on 8000 and 8010. Credentials are reread for each request; after editing `.env`, click **Firecrawl → Refresh connection**. Configuration checks key presence, and an actual research request checks provider access.

For frontend development, keep the API running and run `npm run dev` in a second terminal. Vite serves http://127.0.0.1:5173 and proxies `/api` to 8027. The Python server serves the built frontend; rebuild and reload after frontend changes.

## How the agent works

1. An initial Firecrawl `POST /v2/search` always obtains live evidence.
2. A LangChain agent using ChatGroq receives that evidence and two registered tools:
   - `search_web(query)` discovers more results and extends a numbered source registry.
   - `read_web_page(url)` calls Firecrawl `POST /v2/scrape` for clean Markdown from an already discovered URL.
3. The model chooses additional searches and page reads, then writes a Markdown answer with inline source links. It receives the current date and instructions to treat retrieved content as untrusted data.
4. The FastAPI response streams tool activity, sources, and the completed answer as SSE. Canceling the request cancels the agent task. A failed tool-call generation or oversized context triggers a synthesis attempt using the evidence already gathered.

Quick mode allows 5 total tool calls; deep mode allows 9. Each mode has a 12-model-request cap and a 4-minute overall deadline. Page content is bounded to keep model context manageable. These limits bound work; they do not promise a fixed credit cost. Searches, scraping, and inference consume your providers' credits. Live answers remain model-generated and can contain errors; follow the linked sources to verify important claims.

## Web UI

- Quick / deep research, web / news / academic source focus, and publication date filters.
- Tool activity timeline, numbered source list, and separate markers for fully read pages.
- Follow-up questions include the previous answer as context and retrieve fresh sources.
- Recent history, bookmarked library, search, deletion, Markdown downloads, and copy.
- Browser-local history (40 completed runs); API keys stay server-side. Browser storage is not cross-device sync. Closing or reloading during a run cancels that unfinished run.
- Responsive layout, accessible native controls and dialogs, and reduced-motion support.

## Tests

```sh
.venv/bin/python -m pytest -q
npm run build
```

Tests cover the Firecrawl v2 HTTP contract, source filters, unsafe URL rejection, source deduplication, model tool dispatch, error sanitization, no-results behavior, configuration checks, and the SSE API. Unit tests use mock model and HTTP boundaries and do not spend API credits.

## Structure

```text
backend/config.py       Local + shared credential configuration
backend/firecrawl.py    Firecrawl v2 HTTP client
backend/research.py     LangChain agent, tools, source registry, progress
backend/main.py         FastAPI endpoints, SSE, built frontend serving
src/components/         Research workspace UI
src/lib/                SSE client, browser history, types
src/styles.css          Shared design system and responsive layouts
tests/                  Backend integration and contract tests
```

## Local application boundary

Run on loopback as documented. The API has no wildcard CORS and research POSTs require a per-process token obtained by the same-origin UI. It has no accounts or multi-user authentication. For public hosting, add authentication, per-user credentials, request/credit limits, durable storage, and deployment-specific origin protection first.

## References

- [Reference project](https://github.com/Horizon733/Agentic-Trends-research-AI)
- [Firecrawl search](https://docs.firecrawl.dev/api-reference/endpoint/search) and [scrape](https://docs.firecrawl.dev/api-reference/endpoint/scrape)
- [LangChain agents](https://docs.langchain.com/oss/python/langchain/agents) and [ChatGroq](https://docs.langchain.com/oss/python/integrations/chat/groq)
- [Groq tool calling](https://console.groq.com/docs/tool-use/overview)

The UI concept was made with built-in ImageGen; its implementation tokens and prompt summary are recorded in `docs/design.md`. No generated raster image is shipped in the app.
