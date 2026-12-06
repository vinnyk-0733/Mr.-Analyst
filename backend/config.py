"""
Centralized configuration for the AI Data Analyst backend.
All settings can be overridden via environment variables or backend/.env.
"""

from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings

_BACKEND_DIR = Path(__file__).resolve().parent

_DEFAULT_MODELS = {
    "gemini": "gemini-3.5-flash-lite",
    "openai": "gpt-4o-mini",
}

_DEFAULT_BASE_URLS = {
    "gemini": "https://generativelanguage.googleapis.com/v1beta",
    "openai": "https://api.openai.com/v1",
}


class Settings(BaseSettings):
    # ── LLM Provider ("gemini" or "openai" for any OpenAI-compatible API) ─
    LLM_PROVIDER: str = "gemini"
    LLM_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    LLM_MODEL: str = ""
    LLM_BASE_URL: str = ""

    # ── LLM generation parameters ───────────────────────────────────
    LLM_TIMEOUT_SECONDS: int = 60
    LLM_MAX_TOKENS: int = 300
    LLM_TEMPERATURE: float = 0.0
    LLM_TOP_P: float = 1.0

    # ── Concurrency control ─────────────────────────────────────────
    MAX_CONCURRENT_REQUESTS: int = 12

    # ── Server limits ───────────────────────────────────────────────
    MAX_CSV_SIZE_MB: int = 50

    # ── CORS ────────────────────────────────────────────────────────
    CORS_ORIGINS: list[str] = ["*"]

    model_config = {"env_file": str(_BACKEND_DIR / ".env"), "extra": "ignore"}

    def normalized_provider(self) -> str:
        provider = (self.LLM_PROVIDER or "gemini").strip().lower()
        if provider in ("openai-compatible", "openai_compatible", "groq", "openrouter", "together", "custom"):
            return "openai"
        return provider

    def resolved_api_key(self) -> str:
        if self.LLM_API_KEY.strip():
            return self.LLM_API_KEY.strip()
        if self.normalized_provider() == "gemini" and self.GEMINI_API_KEY.strip():
            return self.GEMINI_API_KEY.strip()
        if self.normalized_provider() == "openai" and self.OPENAI_API_KEY.strip():
            return self.OPENAI_API_KEY.strip()
        return ""

    def resolved_model(self) -> str:
        if self.LLM_MODEL.strip():
            return self.LLM_MODEL.strip()
        return _DEFAULT_MODELS.get(self.normalized_provider(), "gemini-3.5-flash-lite")

    def resolved_base_url(self) -> str:
        if self.LLM_BASE_URL.strip():
            return self.LLM_BASE_URL.strip().rstrip("/")
        return _DEFAULT_BASE_URLS.get(self.normalized_provider(), _DEFAULT_BASE_URLS["gemini"])


settings = Settings()
