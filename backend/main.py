"""Local API and production frontend server. Run with uvicorn backend.main:app."""
import asyncio
import contextlib
import json
import secrets
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .config import Settings
from .research import research

app = FastAPI(title="Scout Research API", version="1.0.0")
# Per-process token: paired with a same-origin check to prevent cross-site credit spending.
SESSION_TOKEN = secrets.token_urlsafe(32)


class ResearchRequest(BaseModel):
    query: str = Field(min_length=3, max_length=500)
    mode: Literal["quick", "deep"] = "deep"
    focus: Literal["web", "news", "academic"] = "web"
    recency: Literal["any", "day", "week", "month", "year"] = "any"
    context: str = Field(default="", max_length=10000)


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.get("/api/config")
async def config():
    settings = Settings.from_env()
    return {
        "groq_configured": bool(settings.groq_api_key),
        "firecrawl_configured": bool(settings.firecrawl_api_key),
        "model": settings.groq_model, "missing": settings.missing,
        "session_token": SESSION_TOKEN,
    }


# This app intentionally binds to loopback and does not enable wildcard CORS.
@app.post("/api/research")
async def run_research(body: ResearchRequest, request: Request):
    if not secrets.compare_digest(request.headers.get("X-Scout-Token", ""), SESSION_TOKEN):
        raise HTTPException(403, "Refresh Scout before starting research.")
    body.query = body.query.strip()
    if len(body.query) < 3:
        raise HTTPException(422, "Enter a research question with at least 3 characters.")
    settings = Settings.from_env()
    if settings.missing:
        raise HTTPException(503, f"Add {', '.join(settings.missing)} to the project's .env, then refresh the connection.")

    async def events():
        queue: asyncio.Queue = asyncio.Queue()
        task = asyncio.create_task(research(settings, body, queue))
        try:
            async with asyncio.timeout(240):
                while True:
                    try:
                        event = await asyncio.wait_for(queue.get(), timeout=10)
                    except TimeoutError:
                        yield ": keep-alive\n\n"
                        continue
                    if event is None:
                        break
                    yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
        except TimeoutError:
            yield 'data: {"type":"error","message":"Research reached the 4-minute limit. Try a narrower question or Quick research."}\n\n'
        finally:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task

    return StreamingResponse(events(), media_type="text/event-stream", headers={
        "Cache-Control": "no-cache", "X-Accel-Buffering": "no",
    })


# After npm run build, the Python server serves the app at http://127.0.0.1:8027.
DIST = Path(__file__).resolve().parents[1] / "dist"
if DIST.is_dir():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    async def frontend(path: str):
        if path.startswith("api/"):
            raise HTTPException(404, "Unknown API route")
        if path == "favicon.svg":
            return FileResponse(DIST / "favicon.svg")
        return FileResponse(DIST / "index.html")
