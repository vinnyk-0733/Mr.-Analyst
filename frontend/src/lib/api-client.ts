/**
 * API client for the FastAPI backend.
 * Replaces the mock LLM with real backend calls.
 */

import type { ChartInstruction } from './mock-llm';

const API_BASE = 'http://localhost:8001';

export interface UploadResponse {
    session_id: string;
    schema: {
        columns: { name: string; type: string; classification: string; nullCount: number; nullPercent: number; uniqueCount: number; sample: string[] }[];
        row_count: number;
        column_names: string[];
        fileName: string;
    };
}

export interface AnalyzeResponse {
    chart_config: ChartInstruction;
    schema: { column_names: string[]; row_count: number };
    row_count: number;
}

/** Upload a CSV file to the backend */
export async function uploadCSV(file: File): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData,
    });

    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || 'Upload failed');
    }

    return res.json();
}

/** Send a question to the backend for LLM analysis */
export async function analyzeQuestion(
    sessionId: string,
    question: string,
    columns: string[]
): Promise<{ instruction: ChartInstruction; prompt: string; rawJson: string }> {
    const res = await fetch(`${API_BASE}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, question }),
    });

    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail));
    }

    const data: AnalyzeResponse = await res.json();
    const instruction = data.chart_config;

    // Build prompt for display purposes
    const prompt = `<|im_start|>system
You are an expert data analyst. Given column names and a user question, output ONLY a valid JSON object. No explanation. No markdown. Just raw JSON.
<|im_end|>
<|im_start|>user
Columns: ${columns.join(', ')}
Question: ${question}
<|im_end|>
<|im_start|>assistant`;

    const rawJson = JSON.stringify(instruction, null, 2);

    return { instruction, prompt, rawJson };
}

/** Check if the backend is healthy */
export async function checkHealth(): Promise<boolean> {
    try {
        const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(3000) });
        return res.ok;
    } catch {
        return false;
    }
}
