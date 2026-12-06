"""
Async HTTP client for external LLM APIs (Gemini and OpenAI-compatible providers).

Uses a pooled httpx.AsyncClient with semaphore-based concurrency control
and logs request latency.
"""

from __future__ import annotations

import asyncio
import logging
import time

import httpx

from config import settings

logger = logging.getLogger(__name__)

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
            timeout=httpx.Timeout(settings.LLM_TIMEOUT_SECONDS, connect=10),
        )
    return _client


async def close_client() -> None:
    """Close the HTTP client (call at shutdown)."""
    global _client
    if _client and not _client.is_closed:
        await _client.aclose()
        _client = None


def health_status() -> dict:
    """Return non-sensitive LLM configuration status."""
    provider = settings.normalized_provider()
    api_key = settings.resolved_api_key()
    return {
        "status": "ok" if api_key else "missing_api_key",
        "provider": provider,
        "model": settings.resolved_model(),
        "base_url": settings.resolved_base_url(),
        "api_key_configured": bool(api_key),
    }


async def _complete_gemini(
    client: httpx.AsyncClient,
    system_prompt: str,
    user_prompt: str,
    api_key: str,
    model: str,
    base_url: str,
) -> str:
    model = model.removeprefix("models/")
    url = f"{base_url}/models/{model}:generateContent"
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }
    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "temperature": settings.LLM_TEMPERATURE,
            "topP": settings.LLM_TOP_P,
            "maxOutputTokens": settings.LLM_MAX_TOKENS,
            "responseMimeType": "application/json",
        },
    }

    resp = await client.post(url, headers=headers, json=payload)
    try:
        resp.raise_for_status()
    except httpx.HTTPStatusError as exc:
        raise RuntimeError(
            f"Gemini API returned {exc.response.status_code}: {exc.response.text[:400]}"
        ) from exc

    data = resp.json()
    candidates = data.get("candidates") or []
    if not candidates:
        block_reason = (data.get("promptFeedback") or {}).get("blockReason")
        raise RuntimeError(f"Gemini API returned no candidates (blockReason={block_reason})")

    parts = (candidates[0].get("content") or {}).get("parts") or []
    text = "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
    if not text:
        raise RuntimeError("Gemini API returned empty content")
    return text


async def _complete_openai(
    client: httpx.AsyncClient,
    system_prompt: str,
    user_prompt: str,
    api_key: str,
    model: str,
    base_url: str,
) -> str:
    url = f"{base_url}/chat/completions"
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": settings.LLM_TEMPERATURE,
        "top_p": settings.LLM_TOP_P,
        "max_tokens": settings.LLM_MAX_TOKENS,
    }

    resp = await client.post(url, headers=headers, json=payload)
    try:
        resp.raise_for_status()
    except httpx.HTTPStatusError as exc:
        raise RuntimeError(
            f"LLM API returned {exc.response.status_code}: {exc.response.text[:400]}"
        ) from exc

    data = resp.json()
    choices = data.get("choices") or []
    if not choices:
        raise RuntimeError("LLM API returned no choices")

    content = ((choices[0].get("message") or {}).get("content") or "").strip()
    if not content:
        raise RuntimeError("LLM API returned empty content")
    return content


async def complete(system_prompt: str, user_prompt: str) -> str:
    """
    Send a completion request to the configured LLM API provider.

    Supports "gemini" (default) and "openai" (any OpenAI-compatible API).
    """
    provider = settings.normalized_provider()
    api_key = settings.resolved_api_key()
    model = settings.resolved_model()
    base_url = settings.resolved_base_url()

    if not api_key:
        if provider == "gemini":
            raise RuntimeError(
                "Missing API key. Set LLM_API_KEY (or GEMINI_API_KEY) in backend/.env."
            )
        if provider == "openai" and not settings.LLM_BASE_URL.strip():
            raise RuntimeError(
                "Missing API key. Set LLM_API_KEY (or OPENAI_API_KEY) in backend/.env."
            )

    sem = _get_semaphore()
    async with sem:
        client = await get_client()
        t0 = time.perf_counter()
        logger.info("Sending %s request (model=%s)", provider, model)

        try:
            if provider == "gemini":
                content = await _complete_gemini(
                    client, system_prompt, user_prompt, api_key, model, base_url
                )
            elif provider == "openai":
                content = await _complete_openai(
                    client, system_prompt, user_prompt, api_key, model, base_url
                )
            else:
                raise RuntimeError(
                    f'Unsupported LLM_PROVIDER "{provider}". Use "gemini" or "openai".'
                )
        except httpx.RequestError as exc:
            raise RuntimeError(f"Failed to reach {provider} API: {exc}") from exc

        elapsed = time.perf_counter() - t0
        logger.info("LLM completion done in %.2fs (provider=%s, model=%s)", elapsed, provider, model)
        return content
