// Replaces the Quick Suite runtime-lib's `aiClient` for a standalone deployment: same call
// shapes (`invoke`, `prompt`, `defineTool`) so ai.ts / sitiAi.ts / SelfAssessment.tsx /
// SelfLearning.tsx ported with only their import line changed. Requests go to this app's own
// API Gateway + Lambda (backend/src/ai_handler.py), which calls Bedrock and returns the same
// {content, stopReason} shape Bedrock's Converse API already uses.
import { getToken, clearToken } from './auth';

export class AIInferenceError extends Error {}

const API_BASE = ((import.meta as any).env?.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function post(path: string, body: any) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  if (res.status === 401) {
    clearToken();
    throw new AIInferenceError('Your session has expired. Please refresh and log in again.');
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { const j = await res.json(); if (j?.error) msg = j.error; } catch { /* ignore */ }
    throw new AIInferenceError(msg);
  }
  return res.json();
}

export const defineTool = (name: string, description: string, inputSchema: any) => ({ name, description, inputSchema });

export const aiClient = {
  invoke: (params: any) => post('/api/ai/invoke', params),
  prompt: (modelId: string, text: string, systemPrompt?: string) => post('/api/ai/prompt', { modelId, text, systemPrompt }),
};
