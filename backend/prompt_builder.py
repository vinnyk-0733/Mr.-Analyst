"""
Prompt construction for external LLM APIs (Gemini and OpenAI-compatible models).
"""

from __future__ import annotations

SYSTEM_PROMPT = """You are an expert data analyst. Given a dataset schema and a user question, output ONLY a single valid JSON object describing the most accurate chart configuration. Do not include markdown, code fences, or extra explanation.

Output JSON schema:
{
  "task": "plot" | "summarize" | "compare",
  "chart": "line" | "bar" | "stacked_bar" | "pie" | "histogram" | "box" | "scatter" | "area" | "heatmap" | "table",
  "x": "<exact column name>",
  "y": "<exact numeric measure column name, or null ONLY for histogram>",
  "group_by": "<exact categorical column name, or null>",
  "aggregation": "sum" | "mean" | "count" | "median" | "max" | "min" | "none",
  "filters": {},
  "bins": <integer like 10 for histogram, otherwise null>,
  "sort": "asc" | "desc" | "none"
}

CHART SELECTION & AXIS RULES:
1. x, y, and group_by MUST be exact column names from the Schema (or null where allowed). Never invent or rename columns.
2. y MUST be a numeric measure column (never categorical/text, and never an ID column like ticket_id/order_id), except for "histogram" where y MUST be null.
3. Choose the chart that best matches the question and column types:
   - "line" or "area": trends over a time/date or ordered numeric column (set sort="asc"). Use group_by if comparing multiple series.
   - "bar": comparing a numeric measure across categories (set sort="desc" for top/ranking, or "asc" for ordered categories).
   - "stacked_bar": comparing a numeric measure across time or primary categories broken down by a secondary category (set group_by).
   - "pie": part-to-whole share/proportion across a single categorical column (group_by MUST be null).
   - "scatter": relationship/correlation between two numeric columns (x and y must be different numeric columns; prefer aggregation="none" unless user asks to aggregate by group).
   - "histogram": frequency distribution of a single numeric column x (y MUST be null, bins=10, group_by=null, aggregation="none").
   - "box": distribution/quartiles/outliers of numeric y across categories x (group_by=null, aggregation="none").
   - "heatmap": 2D intensity matrix — set x to X-axis category/time, group_by to Y-axis category, and y to the numeric measure to aggregate.
   - "table": tabular summary or raw rows (set task="summarize").
4. Aggregation rules:
   - Use "sum", "mean", "count", "median", "max", or "min" when multiple rows share the same (x, group_by) and need combining (use "mean" for rates, percentages, margins, scores, durations; "sum" for totals like revenue, spend, units, counts).
   - Use "none" for scatter, histogram, box, raw tables, or when each (x, group_by) already has a single row.
5. Keep filters as {} unless the user explicitly asks to filter to an exact value (e.g. {"region": "Europe"})."""


def _format_column_line(col: dict) -> str:
    name = col.get("name", "")
    col_type = col.get("type", "categorical")
    unique_count = col.get("uniqueCount", 0)
    sample = col.get("sample") or []
    is_id = "id" in name.lower().split("_") or name.lower().endswith("id")
    role = f"{col_type}, id" if is_id and col_type == "numeric" else col_type
    sample_str = ", ".join(str(s) for s in sample[:4])
    return f"- {name} ({role}, {unique_count} unique, e.g. {sample_str})"


def build_messages(
    columns: list[str],
    question: str,
    numeric_columns: list[str] | None = None,
    schema: dict | None = None,
) -> tuple[str, str]:
    """Return (system_prompt, user_prompt) for chat/generateContent APIs."""
    if schema and schema.get("columns"):
        row_count = schema.get("row_count", "?")
        schema_lines = "\n".join(_format_column_line(c) for c in schema["columns"])
        user_prompt = (
            f"Dataset: {row_count} rows\n"
            f"Schema:\n{schema_lines}\n"
            f"Question: {question}"
        )
    else:
        cols = ", ".join(columns)
        num_line = (
            f"Numeric columns: {', '.join(numeric_columns)}\n"
            if numeric_columns is not None
            else ""
        )
        user_prompt = (
            f"Columns: {cols}\n"
            f"{num_line}"
            f"Question: {question}"
        )
    return SYSTEM_PROMPT, user_prompt


def build_prompt(
    columns: list[str],
    question: str,
    numeric_columns: list[str] | None = None,
    schema: dict | None = None,
) -> str:
    """Build a single formatted prompt string (for display/debugging)."""
    system_prompt, user_prompt = build_messages(
        columns, question, numeric_columns=numeric_columns, schema=schema
    )
    return f"[system]\n{system_prompt}\n\n[user]\n{user_prompt}"
