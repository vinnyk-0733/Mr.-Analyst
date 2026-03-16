"""
AI Data Analyst — FastAPI Backend (Optimized)

High-performance backend that:
  1. Manages a persistent llama.cpp server process
  2. Accepts CSV uploads and extracts schema
  3. Calls the LLM via HTTP (not subprocess per request)
  4. Validates the chart-instruction JSON
  5. Returns structured JSON to the React frontend
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from config import settings
import llama_server
import llama_client
from prompt_builder import build_prompt
from json_validator import extract_json, validate_chart_json
from utils.csv_parser import get_column_names, get_dataframe, parse_csv

# ── Logging ─────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
)
logger = logging.getLogger(__name__)


# ── Lifespan — start/stop llama server ──────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Start llama-server on startup, stop on shutdown."""
    logger.info("Starting llama-server (persistent mode)...")
    llama_server.start()
    logger.info("Backend ready — llama-server is healthy")
    yield
    logger.info("Shutting down llama-server...")
    await llama_client.close_client()
    llama_server.stop()


# ── App ─────────────────────────────────────────────────────────────
app = FastAPI(
    title="AI Data Analyst",
    description="CSV schema extractor + LLM chart planner + JSON validator",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_BYTES = settings.MAX_CSV_SIZE_MB * 1024 * 1024


# ── Request / Response models ───────────────────────────────────────

class AnalyzeRequest(BaseModel):
    session_id: str
    question: str


# ── Endpoints ───────────────────────────────────────────────────────

@app.get("/health")
async def health():
    """Server health check."""
    return {"status": "ok"}


@app.get("/llm-health")
async def llm_health():
    """Check the persistent llama-server status."""
    result = await llama_server.health_check()
    result["server_alive"] = llama_server.is_alive()
    return result


@app.post("/upload")
async def upload_csv(file: UploadFile = File(...)):
    """
    Accept a CSV file, parse it, store the DataFrame in memory,
    and return the schema to the frontend.
    """
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are accepted.")

    contents = await file.read()

    if len(contents) > MAX_BYTES:
        raise HTTPException(
            status_code=400,
            detail=f"File exceeds the {settings.MAX_CSV_SIZE_MB} MB limit.",
        )

    try:
        result = parse_csv(contents, file.filename)
    except Exception as exc:
        logger.exception("CSV parsing failed")
        raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {exc}")

    logger.info(
        "Uploaded %s — %d rows, %d columns, session=%s",
        file.filename,
        result["schema"]["row_count"],
        len(result["schema"]["columns"]),
        result["session_id"],
    )
    return result


@app.post("/analyze")
async def analyze(req: AnalyzeRequest):
    """
    Accept a question, call the LLM via the persistent server,
    validate the JSON, and return the chart configuration.
    """
    # Retrieve session data
    column_names = get_column_names(req.session_id)
    if column_names is None:
        raise HTTPException(
            status_code=400,
            detail="Session not found. Please upload a CSV first.",
        )

    df = get_dataframe(req.session_id)

    # Build prompt and call LLM
    prompt = build_prompt(column_names, req.question)
    logger.info("Analyzing question: %s", req.question)

    try:
        raw_output = await llama_client.complete(prompt)
    except RuntimeError as exc:
        logger.error("LLM call failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"LLM inference failed: {exc}")

    # Extract JSON from raw output
    try:
        chart_json = extract_json(raw_output)
    except ValueError as exc:
        logger.warning("JSON extraction failed: %s | raw=%s", exc, raw_output[:300])
        raise HTTPException(
            status_code=400,
            detail=f"Model did not return valid JSON. {exc}",
        )

    # Validate
    chart_json, errors = validate_chart_json(chart_json, df, req.question)
    if errors:
        logger.warning(f"RAW LLM OUTPUT: {raw_output}")
        logger.warning("Validation errors: %s", errors)
        raise HTTPException(
            status_code=400,
            detail={"message": "Invalid chart instruction from model.", "errors": errors},
        )

    # Build schema summary for the response
    schema = {
        "column_names": column_names,
        "row_count": len(df),
    }

    logger.info("Analysis complete — chart=%s, x=%s, y=%s",
                chart_json.get("chart"), chart_json.get("x"), chart_json.get("y"))

    return {
        "chart_config": chart_json,
        "schema": schema,
        "row_count": len(df),
    }


# ── Entry-point for `python main.py` ───────────────────────────────
if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=False)
