# AI Data Analyst — Backend

Lightweight FastAPI backend that extracts CSV schemas, calls a fine-tuned Qwen GGUF model via `llama-cli`, validates the JSON output, and returns chart instructions to the React frontend.

## Quick Start

```bash
# 1. Create virtual environment
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS / Linux

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run the server
uvicorn main:app --reload --port 8000
# or simply: python main.py
```

The API docs are available at **http://localhost:8000/docs** (Swagger UI).

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET`  | `/health` | Server health check |
| `POST` | `/upload` | Upload a CSV file → returns schema + `session_id` |
| `POST` | `/analyze` | Send `{ session_id, question }` → returns chart config JSON |

## Configuration

All settings can be overridden via environment variables or a `.env` file placed inside `backend/`:

| Variable | Default | Description |
|----------|---------|-------------|
| `LLAMA_CLI_PATH` | `../llama.cpp/build/bin/Release/llama-cli.exe` | Path to llama-cli binary |
| `MODEL_PATH` | `../qwen GGUF mode/qwen-q4.gguf` | Path to GGUF model file |
| `LLM_TIMEOUT_SECONDS` | `120` | Max seconds for LLM subprocess |
| `LLM_MAX_TOKENS` | `200` | Max generation tokens |
| `MAX_CSV_SIZE_MB` | `50` | Max upload file size |
| `CORS_ORIGINS` | `["*"]` | Allowed CORS origins |

## Project Structure

```
backend/
├── main.py              # FastAPI app + endpoints
├── config.py            # Pydantic settings
├── requirements.txt     # Python dependencies
├── utils/
│   ├── csv_parser.py    # CSV parsing + in-memory session store
│   └── llm.py           # llama-cli subprocess + JSON validation
└── README.md
```
