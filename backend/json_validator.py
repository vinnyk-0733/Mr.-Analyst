"""
JSON extraction and chart instruction validation.
Extracted from the original utils/llm.py — same logic, standalone module.
"""

from __future__ import annotations

import json
import re

import pandas as pd

# ── Valid enum values (must stay in sync with the frontend) ──────────
VALID_CHARTS = {
    "line", "bar", "stacked_bar", "pie", "histogram",
    "box", "scatter", "area", "heatmap", "table"
}
VALID_AGGREGATIONS = {"sum", "mean", "count", "median", "max", "min", "none"}
VALID_SORTS = {"asc", "desc", "none", None}
REQUIRED_KEYS = {"x", "y", "aggregation"}

def extract_json(raw: str) -> dict:
    """
    Extract the first valid JSON object from the raw LLM output.
    Handles markdown code fences and leading/trailing noise.
    """
    cleaned = re.sub(r"```(?:json)?\s*", "", raw)
    cleaned = cleaned.strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    match = re.search(r"\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", cleaned, re.DOTALL)
    if match:
        try:
            return json.loads(match.group())
        except json.JSONDecodeError:
            pass

    raise ValueError("Could not extract valid JSON from model output.")


def validate_chart_json(
    obj: dict,
    df: pd.DataFrame,
    question: str = "",
) -> tuple[dict, list[str]]:
    """
    Validate and AUTO-FIX the chart instruction JSON.

    Auto-corrections (logged as warnings, not errors):
      - group_by referencing a non-existent column → set to null
      - aggregation when no grouping and simple x/y → set to "none"
      - sort is null → set to "none"

    Returns (cleaned_obj, errors) — errors is empty when validation passes.
    """
    errors: list[str] = []
    warnings: list[str] = []

    for key in REQUIRED_KEYS:
        if key not in obj or obj[key] is None:
            errors.append(f'Missing required field: "{key}"')

    if obj.get("chart") and obj["chart"] not in VALID_CHARTS:
        errors.append(f'Unsupported chart type: "{obj["chart"]}"')

    if obj.get("aggregation") and obj["aggregation"] not in VALID_AGGREGATIONS:
        errors.append(f'Invalid aggregation: "{obj["aggregation"]}"')

    if "sort" in obj and obj["sort"] not in VALID_SORTS:
        errors.append(f'Invalid sort value: "{obj["sort"]}"')

    col_set = set(df.columns)

    if obj.get("x") and obj["x"] not in col_set:
        errors.append(f'Column "{obj["x"]}" (x) not found in CSV')

    if obj.get("y") and obj["y"] not in col_set:
        errors.append(f'Column "{obj["y"]}" (y) not found in CSV')
    elif obj.get("y"):
        y_col = obj["y"]
        dtype = df[y_col].dtype
        
        is_categorical = False
        
        if dtype == "object" or pd.api.types.is_string_dtype(dtype):
            is_categorical = True
        elif pd.api.types.is_numeric_dtype(dtype):
            measure_keywords = ["revenue", "sales", "price", "cost", "margin", "profit", "mrr", "arr", "returns", "peaks", "usage"]
            is_measure_name = any(kw in y_col.lower() for kw in measure_keywords)
            
            if not is_measure_name and df[y_col].nunique() <= 10:
                if df[y_col].dropna().apply(lambda x: float(x).is_integer()).all():
                    is_categorical = True
                    
        if obj.get("chart") == "histogram":
            # Histograms only need X (the bins), Y is a computed frequency
            obj["y"] = None
            is_categorical = False
            
        if is_categorical:
            # Auto-correct: Smart Measure Selection
            numeric_cols = df.select_dtypes(include=['number']).columns.tolist()
            valid_measure = None
            
            # Step 1: Try to infer from question
            if question:
                q_lower = question.lower()
                for col in numeric_cols:
                    if col.lower() in q_lower and "id" not in col.lower():
                        valid_measure = col
                        break
            
            # Step 2: Fallback to first valid-looking measure
            if not valid_measure:
                for col in numeric_cols:
                    if "id" not in col.lower():
                        valid_measure = col
                        break
                        
            # Step 3: Absolute fallback
            if not valid_measure and numeric_cols:
                valid_measure = numeric_cols[0]
                
            if valid_measure:
                warnings.append(f'Auto-fixed: Y-axis "{y_col}" is categorical. Changed to numeric measure "{valid_measure}" based on context.')
                obj["y"] = valid_measure
            else:
                errors.append(f'Column "{y_col}" is categorical, and no numeric measure was found to replace it with.')

    # ── Auto-fix: hallucinated group_by column ──────────────────────
    if obj.get("group_by") and obj["group_by"] not in col_set:
        warnings.append(
            f'Auto-fixed: group_by "{obj["group_by"]}" not in schema → set to null'
        )
        obj["group_by"] = None
        
    # ── Auto-fix: missing task or chart ─────────────────────────────────
    if not obj.get("task"):
        warnings.append('Auto-fixed: missing "task" → set to "plot"')
        obj["task"] = "plot"
        
    if not obj.get("chart"):
        warnings.append('Auto-fixed: missing "chart" → set to "bar"')
        obj["chart"] = "bar"

    # ── Auto-fix: unnecessary aggregation ───────────────────────────
    # If no grouping and only 2 columns (x + y), aggregation is likely
    # unnecessary — the data is already one value per x-tick.
    if (
        obj.get("group_by") is None
        and obj.get("aggregation") not in (None, "none")
        and len(df.columns) == 2
    ):
        warnings.append(
            f'Auto-fixed: aggregation "{obj["aggregation"]}" → "none" '
            f"(no group_by, simple 2-column schema)"
        )
        obj["aggregation"] = "none"

    # ── Auto-fix: null sort ─────────────────────────────────────────────
    if obj.get("sort") is None:
        warnings.append('Auto-fixed: sort is null → set to "none"')
        obj["sort"] = "none"

    # ── Auto-fix: prefer scatter for certain question keywords ──────────
    if question:
        q_lower = question.lower()
        scatter_keywords = ["but", "despite", "still", "inefficient", "relative to"]
        if any(kw in q_lower for kw in scatter_keywords) and obj.get("chart") != "scatter":
            warnings.append('Auto-fixed: question implies correlation/comparison → chart set to "scatter"')
            obj["chart"] = "scatter"

    # Log warnings (these are auto-fixed, not errors)
    if warnings:
        import logging
        logger = logging.getLogger(__name__)
        for w in warnings:
            logger.warning(w)

    obj.setdefault("filters", {})
    obj.setdefault("bins", None)
    obj.setdefault("sort", None)
    obj.setdefault("group_by", None)

    return obj, errors
