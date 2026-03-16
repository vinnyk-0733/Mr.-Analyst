"""
Async HTTP client for the persistent llama.cpp server.

Sends completion requests with concurrency control,
connection pooling, and performance logging.
"""

from __future__ import annotations

import asyncio
import logging
import time

import httpx

from config import settings

logger = logging.getLogger(__name__)

# ── Concurrency control ─────────────────────────────────────────────
_semaphore: asyncio.Semaphore | None = None
_client: httpx.AsyncClient | None = None


def _get_semaphore() -> asyncio.Semaphore:
    global _semaphore
    if _semaphore is None:
        _semaphore = asyncio.Semaphore(settings.MAX_CONCURRENT_REQUESTS)
    return _semaphore


async def get_client() -> httpx.AsyncClient:
    """Lazy-init a keep-alive HTTP client."""
    global _client
    if _client is None or _client.is_closed:
        _client = httpx.AsyncClient(
            base_url=f"http://127.0.0.1:{settings.LLAMA_SERVER_PORT}",
            timeout=httpx.Timeout(settings.LLM_TIMEOUT_SECONDS, connect=10),
        )
    return _client


async def close_client() -> None:
    """Close the HTTP client (call at shutdown)."""
    global _client
    if _client and not _client.is_closed:
        await _client.aclose()
        _client = None


async def complete(prompt: str) -> str:
    """
    Send a completion request to the llama server.

    Returns the generated text. Applies concurrency limiting
    via semaphore and logs performance metrics.
    """
    sem = _get_semaphore()
    async with sem:
        client = await get_client()

        payload = {
            "prompt": prompt,
            "n_predict": settings.LLM_MAX_TOKENS,
            "temperature": settings.LLM_TEMPERATURE,
            "top_p": settings.LLM_TOP_P,
            "repeat_penalty": settings.LLM_REPEAT_PENALTY,
            "stream": False,
            "cache_prompt": True,
        }

        t0 = time.perf_counter()
        logger.info("Sending completion request (queue=%d/%d)",
                     settings.MAX_CONCURRENT_REQUESTS - sem._value,
                     settings.MAX_CONCURRENT_REQUESTS)

        try:
            resp = await client.post("/completion", json=payload)
            resp.raise_for_status()
        except httpx.HTTPStatusError as exc:
            raise RuntimeError(
                f"llama-server returned {exc.response.status_code}: "
                f"{exc.response.text[:300]}"
            )
        except httpx.ConnectError:
            raise RuntimeError(
                "Cannot connect to llama-server. Is it running?"
            )

        elapsed = time.perf_counter() - t0
        data = resp.json()

        tokens = data.get("tokens_predicted", 0)
        logger.info(
            "Completion done in %.2fs — %d tokens (%.1f tok/s)",
            elapsed, tokens, tokens / elapsed if elapsed > 0 else 0,
        )

        content = data.get("content", "")
        if not content:
            raise RuntimeError("llama-server returned empty content")

        return content
