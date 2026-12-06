"""
CSV parsing and schema extraction.

Mirrors the frontend's ColumnInfo structure so the backend returns
identical schema objects the React app already knows how to consume.
"""

from __future__ import annotations

import re
import uuid
from typing import Any

import pandas as pd

# ── In-memory session store ─────────────────────────────────────────
_sessions: dict[str, dict[str, Any]] = {}

_DATE_PATTERNS = [
    re.compile(r"^\d{4}-\d{2}-\d{2}$"),
    re.compile(r"^\d{2}/\d{2}/\d{4}$"),
    re.compile(r"^\d{4}/\d{2}/\d{2}$"),
    re.compile(r"^\d{2}-\d{2}-\d{4}$"),
    re.compile(r"^\w+ \d{1,2}, \d{4}$"),
    re.compile(r"^\d{4}-\d{2}$"),
    re.compile(r"^\d{4}-Q[1-4]$"),
]


def _is_date_string(value: str) -> bool:
    if not value or not value.strip():
        return False
    v = value.strip()
    return any(p.match(v) for p in _DATE_PATTERNS)


def _detect_column_type(series: pd.Series) -> str:
    """Return 'numeric', 'categorical', or 'date'."""
    non_null = series.dropna().astype(str).str.strip()
    non_null = non_null[non_null != ""]
    if non_null.empty:
        return "categorical"

    sample = non_null.head(100)

    date_count = sample.apply(_is_date_string).sum()
    if date_count / len(sample) > 0.7:
        return "date"

    num_count = sample.apply(lambda v: _safe_is_numeric(v)).sum()
    if num_count / len(sample) > 0.7:
        return "numeric"

    return "categorical"


def _safe_is_numeric(val: Any) -> bool:
    try:
        float(val)
        return True
    except (ValueError, TypeError):
        return False


def _classification(col_type: str) -> str:
    if col_type == "date":
        return "time"
    if col_type == "numeric":
        return "measure"
    return "dimension"


def parse_csv(file_bytes: bytes, filename: str) -> dict:
    """
    Parse CSV bytes, store the DataFrame in memory, and return a schema
    dict matching the frontend's ``ParsedCSV`` / ``ColumnInfo`` interfaces.

    Returns
    -------
    dict with keys: session_id, schema
    """
    df = pd.read_csv(
        pd.io.common.BytesIO(file_bytes),
        keep_default_na=True,
        na_values=[""],
    )

    session_id = uuid.uuid4().hex

    columns_info: list[dict] = []
    for col in df.columns:
        series = df[col]
        col_type = _detect_column_type(series)
        null_count = int(series.isna().sum())
        unique_count = int(series.nunique(dropna=True))
        sample = (
            series.dropna()
            .unique()[:5]
            .tolist()
        )
        # Convert numpy types to plain Python types for JSON serialisation
        sample = [str(s) for s in sample]

        columns_info.append(
            {
                "name": col,
                "type": col_type,
                "classification": _classification(col_type),
                "nullCount": null_count,
                "nullPercent": round((null_count / len(df)) * 100) if len(df) else 0,
                "uniqueCount": unique_count,
                "sample": sample,
            }
        )

    schema = {
        "columns": columns_info,
        "row_count": len(df),
        "column_names": list(df.columns),
        "fileName": filename,
    }
    _sessions[session_id] = {"df": df, "schema": schema}
    return {"session_id": session_id, "schema": schema}


def get_dataframe(session_id: str) -> pd.DataFrame | None:
    """Retrieve a previously stored DataFrame by session ID."""
    session = _sessions.get(session_id)
    return session["df"] if session else None


def get_schema(session_id: str) -> dict | None:
    """Retrieve the parsed schema dict for a session, or None if not found."""
    session = _sessions.get(session_id)
    return session["schema"] if session else None


def get_column_names(session_id: str) -> list[str] | None:
    """Return column names for a session, or None if not found."""
    df = get_dataframe(session_id)
    if df is None:
        return None
    return list(df.columns)
