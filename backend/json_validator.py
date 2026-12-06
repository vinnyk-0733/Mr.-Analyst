"""
JSON extraction and chart instruction validation.
"""

from __future__ import annotations

import json
import logging
import re

import pandas as pd

logger = logging.getLogger(__name__)

# ── Valid enum values (must stay in sync with the frontend) ──────────
VALID_CHARTS = {
    "line", "bar", "stacked_bar", "pie", "histogram",
    "box", "scatter", "area", "heatmap", "table",
}
VALID_AGGREGATIONS = {"sum", "mean", "count", "median", "max", "min", "none"}
VALID_SORTS = {"asc", "desc", "none", None}
REQUIRED_KEYS = {"x", "aggregation"}

_MEASURE_KEYWORDS = (
    "revenue", "sales", "price", "cost", "margin", "profit", "mrr", "arr",
    "returns", "peaks", "usage", "units", "sold", "quantity", "count",
    "score", "satisfaction", "csat", "nps", "time", "duration", "rate",
    "ratio", "spend", "amount", "total", "value", "turnover", "stock",
    "days", "cac", "ltv", "deal", "churn",
)
_MEAN_KEYWORDS = (
    "rate", "ratio", "margin", "score", "satisfaction", "csat", "nps",
    "price", "time", "duration", "avg", "average", "mean", "percent", "pct",
    "churn", "deal_size",
)
_TIME_NAME_KEYWORDS = ("date", "month", "year", "week", "day", "hour", "quarter", "time")


def _is_id_column(name: str) -> bool:
    lower = name.lower()
    tokens = re.split(r"[_\-\s]+", lower)
    return "id" in tokens or lower.endswith("id")


def _prefer_mean_for_column(col: str | None) -> bool:
    if not col:
        return False
    lower = col.lower()
    return any(kw in lower for kw in _MEAN_KEYWORDS)


def _select_measure_column(
    df: pd.DataFrame,
    question: str = "",
    exclude: set[str] | None = None,
) -> str | None:
    exclude = exclude or set()
    numeric_cols = [
        c for c in df.select_dtypes(include=["number"]).columns.tolist()
        if c not in exclude
    ]
    if not numeric_cols:
        return None

    if question:
        q_lower = question.lower()
        for col in numeric_cols:
            col_phrase = col.lower().replace("_", " ")
            if (col.lower() in q_lower or col_phrase in q_lower) and not _is_id_column(col):
                return col

    for col in numeric_cols:
        if not _is_id_column(col):
            return col

    return numeric_cols[0]


def extract_json(raw: str) -> dict:
    """
    Extract the first valid JSON object from the raw LLM output.
    Handles markdown code fences and leading/trailing noise.
    """
    cleaned = re.sub(r"```(?:json)?\s*", "", raw).strip()

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    match = re.search(r"\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", cleaned, re.DOTALL)
    if match:
        try:
            parsed = json.loads(match.group())
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

    raise ValueError("Could not extract valid JSON from model output.")


def validate_chart_json(
    obj: dict,
    df: pd.DataFrame,
    question: str = "",
) -> tuple[dict, list[str]]:
    """
    Validate and AUTO-FIX the chart instruction JSON against the DataFrame schema.

    Returns (cleaned_obj, errors) — errors is empty when validation passes.
    """
    if not isinstance(obj, dict):
        return {}, ["Model output must be a JSON object."]

    errors: list[str] = []
    warnings: list[str] = []

    # Normalize table fallback when an LLM emits task="table" with chart="none"
    if obj.get("task") == "table" and obj.get("chart") in (None, "none"):
        obj["chart"] = "table"
        obj["task"] = "summarize"

    if obj.get("chart") == "table":
        if not obj.get("x") and len(df.columns) > 0:
            obj["x"] = df.columns[0]
        if not obj.get("y") and len(df.columns) > 1:
            obj["y"] = _select_measure_column(df, question) or df.columns[1]
        if not obj.get("aggregation"):
            obj["aggregation"] = "none"

    for key in REQUIRED_KEYS:
        if key not in obj or obj[key] is None:
            errors.append(f'Missing required field: "{key}"')

    if obj.get("chart") != "histogram" and ("y" not in obj or obj["y"] is None):
        errors.append('Missing required field: "y"')

    if obj.get("chart") and obj["chart"] not in VALID_CHARTS:
        errors.append(f'Unsupported chart type: "{obj["chart"]}"')

    if obj.get("aggregation") and obj["aggregation"] not in VALID_AGGREGATIONS:
        errors.append(f'Invalid aggregation: "{obj["aggregation"]}"')

    if "sort" in obj and obj["sort"] not in VALID_SORTS:
        errors.append(f'Invalid sort value: "{obj["sort"]}"')

    col_set = set(df.columns)

    if obj.get("x") and obj["x"] not in col_set:
        errors.append(f'Column "{obj["x"]}" (x) not found in CSV')

    if obj.get("chart") == "histogram":
        obj["y"] = None
        obj["group_by"] = None
        if obj.get("bins") is None:
            obj["bins"] = 10
        if obj.get("x") in col_set and not pd.api.types.is_numeric_dtype(df[obj["x"]]):
            numeric_x = _select_measure_column(df, question)
            if numeric_x:
                warnings.append(
                    f'Auto-fixed: histogram x "{obj["x"]}" is non-numeric → changed to "{numeric_x}"'
                )
                obj["x"] = numeric_x

    if obj.get("y") and obj["y"] not in col_set:
        errors.append(f'Column "{obj["y"]}" (y) not found in CSV')
    elif obj.get("y"):
        y_col = obj["y"]
        dtype = df[y_col].dtype

        is_invalid_y = False
        if dtype == "object" or pd.api.types.is_string_dtype(dtype):
            is_invalid_y = True
        elif pd.api.types.is_numeric_dtype(dtype):
            if _is_id_column(y_col):
                # Only replace ID column if there is a better non-ID numeric measure
                non_id_measures = [
                    c for c in df.select_dtypes(include=["number"]).columns
                    if not _is_id_column(c)
                ]
                if non_id_measures:
                    is_invalid_y = True
            else:
                q_lower = question.lower() if question else ""
                mentioned_in_q = (
                    y_col.lower() in q_lower
                    or y_col.lower().replace("_", " ") in q_lower
                )
                is_measure_name = any(kw in y_col.lower() for kw in _MEASURE_KEYWORDS)
                if not mentioned_in_q and not is_measure_name and df[y_col].nunique() <= 10:
                    if df[y_col].dropna().apply(lambda v: float(v).is_integer()).all():
                        is_invalid_y = True

        if is_invalid_y:
            # If heatmap put the 2nd category in y without group_by, preserve it as group_by
            if obj.get("chart") == "heatmap" and not obj.get("group_by"):
                obj["group_by"] = y_col

            valid_measure = _select_measure_column(df, question)
            if valid_measure:
                warnings.append(
                    f'Auto-fixed: Y-axis "{y_col}" is categorical/ID. '
                    f'Changed to numeric measure "{valid_measure}".'
                )
                obj["y"] = valid_measure
            else:
                errors.append(
                    f'Column "{y_col}" is categorical, and no numeric measure was found to replace it with.'
                )

    # ── Auto-fix: scatter with identical x and y ────────────────────
    if (
        obj.get("chart") == "scatter"
        and obj.get("x") in col_set
        and obj.get("y") in col_set
        and obj["x"] == obj["y"]
    ):
        alt_y = _select_measure_column(df, question, exclude={obj["x"]})
        if alt_y:
            warnings.append(f'Auto-fixed: scatter x and y were identical → y set to "{alt_y}"')
            obj["y"] = alt_y

    # ── Auto-fix: hallucinated group_by column ──────────────────────
    if obj.get("group_by") and obj["group_by"] not in col_set:
        warnings.append(
            f'Auto-fixed: group_by "{obj["group_by"]}" not in schema → set to null'
        )
        obj["group_by"] = None

    # ── Auto-fix: pie charts should not have group_by ───────────────
    if obj.get("chart") == "pie" and obj.get("group_by"):
        warnings.append('Auto-fixed: pie chart does not support group_by → set to null')
        obj["group_by"] = None

    # ── Auto-fix: heatmap needs a secondary axis in group_by ────────
    if obj.get("chart") == "heatmap" and (
        not obj.get("group_by") or obj.get("group_by") == obj.get("x")
    ):
        cat_candidates = [
            c for c in df.columns
            if c != obj.get("x")
            and c != obj.get("y")
            and not pd.api.types.is_numeric_dtype(df[c])
        ]
        if cat_candidates:
            obj["group_by"] = cat_candidates[0]
            warnings.append(
                f'Auto-fixed: heatmap missing group_by → set to "{cat_candidates[0]}"'
            )

    # ── Auto-fix: missing task or chart ─────────────────────────────
    if not obj.get("task"):
        warnings.append('Auto-fixed: missing "task" → set to "plot"')
        obj["task"] = "plot"

    if not obj.get("chart"):
        warnings.append('Auto-fixed: missing "chart" → set to "bar"')
        obj["chart"] = "bar"

    # ── Auto-fix: filters validation ────────────────────────────────
    if not isinstance(obj.get("filters"), dict):
        obj["filters"] = {}
    else:
        invalid_filter_keys = [k for k in obj["filters"] if k not in col_set]
        for k in invalid_filter_keys:
            del obj["filters"][k]
            warnings.append(f'Auto-fixed: removed unknown filter column "{k}"')

    # ── Auto-fix: duplicate-aware aggregation ───────────────────────
    if not errors and obj.get("x") in col_set:
        chart = obj.get("chart")
        key_cols = [obj["x"], obj["group_by"]] if obj.get("group_by") else [obj["x"]]
        has_dupes = bool(df.duplicated(subset=key_cols).any())

        if chart in {"line", "bar", "stacked_bar", "area", "pie"}:
            if obj.get("aggregation") in (None, "none") and has_dupes:
                chosen = "mean" if _prefer_mean_for_column(obj.get("y")) else "sum"
                warnings.append(
                    f'Auto-fixed: multiple rows per {key_cols} → aggregation set to "{chosen}"'
                )
                obj["aggregation"] = chosen
            elif (
                obj.get("group_by") is None
                and obj.get("aggregation") not in (None, "none")
                and len(df.columns) == 2
                and not has_dupes
            ):
                warnings.append(
                    f'Auto-fixed: aggregation "{obj["aggregation"]}" → "none" '
                    "(no duplicate x values in 2-column schema)"
                )
                obj["aggregation"] = "none"
        elif chart in {"histogram", "box"} and obj.get("aggregation") != "none":
            warnings.append(f'Auto-fixed: {chart} aggregation → "none"')
            obj["aggregation"] = "none"

    # ── Auto-fix: chronological sort for time-series charts ─────────
    if obj.get("sort") is None:
        obj["sort"] = "none"

    if (
        obj.get("chart") in {"line", "area", "stacked_bar"}
        and obj.get("sort") == "none"
        and obj.get("x") in col_set
        and any(kw in obj["x"].lower() for kw in _TIME_NAME_KEYWORDS)
    ):
        obj["sort"] = "asc"
        warnings.append(f'Auto-fixed: time-series x "{obj["x"]}" → sort set to "asc"')

    # ── Auto-fix: prefer scatter for certain question keywords ──────
    if question and obj.get("chart") != "histogram" and obj.get("y") is not None:
        q_lower = question.lower()
        scatter_pattern = r"\b(?:but|despite|still|inefficient|relative to)\b"
        if re.search(scatter_pattern, q_lower) and obj.get("chart") != "scatter":
            warnings.append(
                'Auto-fixed: question implies correlation/comparison → chart set to "scatter"'
            )
            obj["chart"] = "scatter"

    if warnings:
        for w in warnings:
            logger.warning(w)

    obj.setdefault("bins", None)
    obj.setdefault("sort", "none")
    obj.setdefault("group_by", None)

    return obj, errors
