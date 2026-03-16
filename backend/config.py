"""
Centralized configuration for the AI Data Analyst backend.
All settings can be overridden via environment variables or a .env file.
"""

import os
from pathlib import Path

from pydantic_settings import BaseSettings

_BACKEND_DIR = Path(__file__).resolve().parent
_PROJECT_ROOT = _BACKEND_DIR.parent


def _detect_cpu_threads() -> int:
    """Use ~75% of available cores, minimum 2."""
    cores = os.cpu_count() or 4
    return max(2, int(cores * 0.75))


class Settings(BaseSettings):
    # ── Paths ────────────────────────────────────────────────────────
    LLAMA_SERVER_PATH: str = str(
        _PROJECT_ROOT / "llama.cpp" / "build" / "bin" / "Release" / "llama-server.exe"
    )
    MODEL_PATH: str = str(_PROJECT_ROOT / "qwen GGUF mode" / "qwen-q4.gguf")

    # ── Llama server parameters ─────────────────────────────────────
    LLAMA_SERVER_PORT: int = 8090
    LLAMA_THREADS: int = 10
    LLAMA_CTX_SIZE: int = 2048
    LLAMA_PARALLEL: int = 6       # concurrent inference slots
    LLAMA_BATCH_SIZE: int = 512

    # ── LLM generation parameters ───────────────────────────────────
    LLM_TIMEOUT_SECONDS: int = 120
    LLM_MAX_TOKENS: int = 200
    LLM_TEMPERATURE: float = 0.0
    LLM_TOP_P: float = 1.0
    LLM_REPEAT_PENALTY: float = 1.0

    # ── Concurrency control ─────────────────────────────────────────
    MAX_CONCURRENT_REQUESTS: int = 12

    # ── Server limits ───────────────────────────────────────────────
    MAX_CSV_SIZE_MB: int = 50

    # ── CORS ────────────────────────────────────────────────────────
    CORS_ORIGINS: list[str] = ["*"]

    model_config = {"env_file": str(_BACKEND_DIR / ".env"), "extra": "ignore"}


settings = Settings()
