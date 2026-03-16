"""
Prompt construction for the Qwen chat template.

The system prompt is a module-level constant — it never changes
and benefits from llama-server's prompt caching.
"""

from __future__ import annotations

SYSTEM_PROMPT = (
    "You are an expert data analyst. Given column names and a user question, "
    "output ONLY a valid JSON object. No explanation. No markdown. Just raw JSON.\n"
    "\n"
    "STRICT RULES:\n"
    "- x, y, and group_by MUST be actual column names from the provided Columns list.\n"
    "- y MUST be a numeric measure. Do NOT use categorical (text) columns as y.\n"
    "- Do NOT invent or hallucinate column names that are not in the list.\n"
    "- If no grouping column exists in the list, set group_by to null.\n"
    "- If the data is already one value per x-tick (e.g. 2 columns only), set aggregation to \"none\".\n"
    "- Only use aggregation (sum, mean, count, etc.) when there are multiple rows per x-value that need combining."
)


def build_prompt(columns: list[str], question: str) -> str:
    """
    Build the Qwen chat-template prompt.

    The system block is identical across all requests, enabling
    the llama-server prompt prefix cache to skip re-processing it.
    """
    cols = ", ".join(columns)
    return (
        f"<|im_start|>system\n{SYSTEM_PROMPT}\n<|im_end|>\n"
        f"<|im_start|>user\n"
        f"Columns: {cols}\n"
        f"Question: {question}\n"
        f"<|im_end|>\n"
        f"<|im_start|>assistant"
    )
