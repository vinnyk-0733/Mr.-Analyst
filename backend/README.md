# AI Data Analyst — Backend

Lightweight FastAPI backend that extracts CSV schemas, calls an external LLM API (Google Gemini by default, or any OpenAI-compatible API), validates the JSON output, and returns chart instructions to the React frontend.

## Quick Start

```bash
# 1. Create / activate virtual environment
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS / Linux

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure your API key
copy .env.example .env       # Windows (or cp .env.example .env on macOS/Linux)
# Edit .env and set LLM_API_KEY=...

# 4. Run the server
python main.py
# or: uvicorn main:app --reload --port 8001
```

The API docs are available at **http://localhost:8001/docs** (Swagger UI).

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET`  | `/health` | Server health check |
| `GET`  | `/llm-health` | Active LLM provider, model, and API key status |
| `POST` | `/upload` | Upload a CSV file → returns schema + `session_id` |
| `POST` | `/analyze` | Send `{ session_id, question }` → returns chart config JSON |

## Configuration (`backend/.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `LLM_PROVIDER` | `gemini` | `"gemini"` or `"openai"` (any OpenAI-compatible API) |
| `LLM_API_KEY` | `""` | API key (`GEMINI_API_KEY` / `OPENAI_API_KEY` also work) |
| `LLM_MODEL` | `gemini-3.5-flash-lite` / `gpt-4o-mini` | Model ID for the selected provider |
| `LLM_BASE_URL` | Provider default | Custom base URL (e.g. Groq, OpenRouter, Together, Ollama) |
| `LLM_TIMEOUT_SECONDS` | `60` | Max seconds per LLM HTTP request |
| `LLM_MAX_TOKENS` | `300` | Max generation tokens |
| `LLM_TEMPERATURE` | `0.0` | Sampling temperature |
| `MAX_CSV_SIZE_MB` | `50` | Max upload file size |
| `CORS_ORIGINS` | `["*"]` | Allowed CORS origins |

## Project Structure

```
backend/
├── main.py              # FastAPI app + endpoints
├── config.py            # Pydantic settings
├── llm_client.py        # Async Gemini & OpenAI-compatible HTTP client
├── prompt_builder.py    # System + user prompt builder
├── json_validator.py    # JSON extraction, validation & auto-fix
├── .env.example         # Environment variable template
├── requirements.txt     # Python dependencies
├── utils/
│   └── csv_parser.py    # CSV parsing + in-memory session store
└── README.md
```
