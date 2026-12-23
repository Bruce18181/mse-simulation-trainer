// Feedback submission and the separate stakeholder review login, both calling the backend's
// feedback_handler.py routes. Deliberately uses its OWN localStorage token keys (not auth.ts's
// mse-auth-token) for the stakeholder review session, so a stakeholder's review login never
// touches, and can never be confused with, a nurse's regular app login.
import { getToken as getAppToken, clearToken as clearAppToken } from './auth';

const API_BASE = ((import.meta as any).env?.VITE_API_BASE_URL || '').replace(/\/$/, '');

// ---- Feedback submission (uses the regular app session) --------------------------------
export interface FeedbackSubmission {
  message: string;
  category?: string;
  rating?: number;
  name?: string;
  page?: string;
}

export async function submitFeedback(f: FeedbackSubmission): Promise<void> {
  const token = getAppToken();
  const res = await fetch(`${API_BASE}/api/feedback/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(f),
  });
  if (res.status === 401) { clearAppToken(); throw new Error('Your session has expired. Please refresh and log in again.'); }
  if (!res.ok) {
    let msg = `Could not send feedback (${res.status}).`;
    try { const j = await res.json(); if (j?.error) msg = j.error; } catch { /* ignore */ }
    throw new Error(msg);
  }
}

// ---- Stakeholder feedback review (its own, separate passcode and session) --------------
const REVIEW_TOKEN_KEY = 'mse-feedback-review-token';
const REVIEW_EXP_KEY = 'mse-feedback-review-exp';

export function getReviewToken(): string | null {
  const exp = Number(localStorage.getItem(REVIEW_EXP_KEY) || 0);
  if (!exp || Date.now() > exp) return null;
  return localStorage.getItem(REVIEW_TOKEN_KEY);
}

export function clearReviewToken() {
  localStorage.removeItem(REVIEW_TOKEN_KEY);
  localStorage.removeItem(REVIEW_EXP_KEY);
}

export function isReviewAuthed(): boolean {
  return !!getReviewToken();
}

export async function reviewLogin(passcode: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/feedback/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Incorrect passcode. Please try again.');
    throw new Error(`Login failed (${res.status}).`);
  }
  const data = await res.json();
  localStorage.setItem(REVIEW_TOKEN_KEY, data.token);
  localStorage.setItem(REVIEW_EXP_KEY, String(data.expiresAt));
}

export function reviewLogout() {
  clearReviewToken();
}

export interface FeedbackItem {
  id: string;
  message: string;
  category: string;
  rating: number | null;
  name: string | null;
  page: string | null;
  submittedAt: number;
}

export async function listFeedback(): Promise<FeedbackItem[]> {
  const token = getReviewToken();
  const res = await fetch(`${API_BASE}/api/feedback/list`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (res.status === 401) { clearReviewToken(); throw new Error('Your review session has expired. Please log in again.'); }
  if (!res.ok) {
    let msg = `Could not load feedback (${res.status}).`;
    try { const j = await res.json(); if (j?.error) msg = j.error; } catch { /* ignore */ }
    throw new Error(msg);
  }
  const data = await res.json();
  return data.items || [];
}
