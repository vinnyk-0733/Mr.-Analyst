"""
Persistent llama.cpp server process manager.

Launches llama-server once at startup, keeps it alive,
and shuts it down gracefully on exit.
"""

from __future__ import annotations

import asyncio
import logging
import subprocess
import threading
import time

import httpx

from config import settings

logger = logging.getLogger(__name__)

_process: subprocess.Popen | None = None
_stderr_thread: threading.Thread | None = None


def _stream_stderr(proc: subprocess.Popen) -> None:
    """Read stderr from llama-server in a daemon thread and log it."""
    try:
        for line in iter(proc.stderr.readline, b""):
            text = line.decode(errors="replace").rstrip()
            if text:
                logger.error("[llama-server] %s", text)
    except Exception:
        pass


def start() -> None:
    """Launch the llama-server process (blocking until healthy)."""
    global _process, _stderr_thread

    if _process and _process.poll() is None:
        logger.info("llama-server already running (pid=%d)", _process.pid)
        return

    cmd = [
        settings.LLAMA_SERVER_PATH,
        "-m", settings.MODEL_PATH,
        "--port", str(settings.LLAMA_SERVER_PORT),
        "--threads", str(settings.LLAMA_THREADS),
        "--ctx-size", str(settings.LLAMA_CTX_SIZE),
        "--parallel", str(settings.LLAMA_PARALLEL),
        "--batch-size", str(settings.LLAMA_BATCH_SIZE),
        "-ngl", "0",                # force CPU-only
    ]

    logger.info(
        "Starting llama-server: port=%d threads=%d ctx=%d parallel=%d",
        settings.LLAMA_SERVER_PORT,
        settings.LLAMA_THREADS,
        settings.LLAMA_CTX_SIZE,
        settings.LLAMA_PARALLEL,
    )

    _process = subprocess.Popen(
        cmd,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )

    _stderr_thread = threading.Thread(
        target=_stream_stderr, args=(_process,), daemon=True
    )
    _stderr_thread.start()

    # Wait for the server to become healthy
    _wait_for_health(timeout=120)
    logger.info("llama-server ready (pid=%d)", _process.pid)


def _wait_for_health(timeout: int = 120) -> None:
    """Poll the server /health endpoint until it responds 200."""
    url = f"http://127.0.0.1:{settings.LLAMA_SERVER_PORT}/health"
    deadline = time.monotonic() + timeout

    while time.monotonic() < deadline:
        if _process and _process.poll() is not None:
            raise RuntimeError(
                f"llama-server exited with code {_process.returncode} during startup"
            )
        try:
            resp = httpx.get(url, timeout=2)
            if resp.status_code == 200:
                return
        except httpx.ConnectError:
            pass
        time.sleep(1)

    raise RuntimeError(f"llama-server did not become healthy within {timeout}s")


def stop() -> None:
    """Gracefully terminate the llama-server process."""
    global _process
    if _process is None:
        return

    if _process.poll() is None:
        logger.info("Stopping llama-server (pid=%d)", _process.pid)
        _process.terminate()
        try:
            _process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            logger.warning("llama-server did not exit, killing")
            _process.kill()
            _process.wait()

    _process = None
    logger.info("llama-server stopped")


def is_alive() -> bool:
    """Check if the server process is still running."""
    return _process is not None and _process.poll() is None


async def health_check() -> dict:
    """Async health check — returns the server's /health response."""
    url = f"http://127.0.0.1:{settings.LLAMA_SERVER_PORT}/health"
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(url, timeout=5)
            return {"status": "ok", "server_status": resp.status_code}
    except Exception as exc:
        return {"status": "error", "detail": str(exc)}
