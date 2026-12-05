"""Small, explicit Firecrawl v2 client; credentials never leave the server."""
import asyncio
import ipaddress
from urllib.parse import urlparse

import httpx


class FirecrawlError(Exception):
    pass


def public_url(url: str) -> str:
    """Allow only public HTTP(S) source URLs, never local/credential-bearing URLs."""
    try:
        parsed = urlparse(url)
        host = (parsed.hostname or "").lower().rstrip(".")
        if parsed.scheme not in {"https", "http"} or not host or parsed.username or parsed.password:
            raise ValueError
        if host == "localhost" or host.endswith((".local", ".internal", ".localhost")) or "." not in host:
            raise ValueError
        try:
            address = ipaddress.ip_address(host)
        except ValueError:
            address = None
        if address is not None and not address.is_global:
            raise ValueError
        # Accessing port validates malformed port values too.
        if parsed.port not in {None, 80, 443}:
            raise ValueError
        return parsed._replace(fragment="").geturl()
    except (ValueError, TypeError):
        raise FirecrawlError("Only public HTTP or HTTPS source URLs are supported.") from None


class FirecrawlClient:
    BASE_URL = "https://api.firecrawl.dev/v2"

    def __init__(self, api_key: str, client: httpx.AsyncClient):
        self.api_key = api_key
        self.client = client

    async def _post(self, path: str, payload: dict) -> dict:
        for attempt in range(2):
            try:
                response = await self.client.post(
                    self.BASE_URL + path,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json=payload,
                    timeout=65,
                )
            except httpx.TimeoutException:
                raise FirecrawlError("Firecrawl timed out. Try a shorter query or retry this research.") from None
            except httpx.RequestError:
                raise FirecrawlError("Could not connect to Firecrawl. Check your network and retry.") from None
            if response.status_code in {429, 502, 503} and attempt == 0:
                await asyncio.sleep(1)
                continue
            errors = {
                401: "The Firecrawl API key is invalid. Update FIRECRAWL_API_KEY in .env.",
                402: "Your Firecrawl account has insufficient credits.",
                403: "Firecrawl denied this request. Check your API key and account permissions.",
                429: "Firecrawl is rate limited. Wait a moment and retry.",
            }
            if response.is_error:
                raise FirecrawlError(errors.get(response.status_code, f"Firecrawl request failed (HTTP {response.status_code})."))
            try:
                body = response.json()
            except ValueError:
                raise FirecrawlError("Firecrawl returned an unreadable response. Please retry.") from None
            if not isinstance(body, dict) or body.get("success") is False:
                raise FirecrawlError("Firecrawl could not complete the request. Try another query.")
            data = body.get("data", {})
            if not isinstance(data, dict):
                raise FirecrawlError("Firecrawl returned an unexpected response format.")
            return data
        raise FirecrawlError("Firecrawl is temporarily unavailable.")

    async def search(self, query: str, *, limit: int = 5, focus: str = "web", recency: str = "any") -> list[dict]:
        payload: dict = {
            "query": query[:500], "limit": min(max(limit, 1), 8),
            "sources": ["news" if focus == "news" else "web"],
        }
        if focus == "academic":
            payload["includeDomains"] = ["arxiv.org", "nature.com", "pubmed.ncbi.nlm.nih.gov", "science.org", "acm.org"]
        if recency in {"day", "week", "month", "year"}:
            payload["tbs"] = f"qdr:{ {'day': 'd', 'week': 'w', 'month': 'm', 'year': 'y'}[recency] }"
        data = await self._post("/search", payload)
        results = data.get("news" if focus == "news" else "web", [])
        if not isinstance(results, list):
            raise FirecrawlError("Firecrawl returned an unexpected search format.")
        return [item for item in results if isinstance(item, dict) and item.get("url")]

    async def scrape(self, url: str) -> dict:
        data = await self._post("/scrape", {
            "url": public_url(url), "formats": ["markdown"],
            "onlyMainContent": True, "timeout": 45000,
        })
        metadata = data.get("metadata") or {}
        if metadata.get("statusCode", 200) >= 400 or metadata.get("error"):
            raise FirecrawlError("This source could not be read. Choose another search result.")
        if not data.get("markdown"):
            raise FirecrawlError("This page has no readable content. Choose another source.")
        return data
