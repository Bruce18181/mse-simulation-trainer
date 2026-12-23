// Shared-passcode login: calls the backend's /api/auth/login, stores the signed token and
// its expiry in localStorage, and reports whether the current token is still valid.
const TOKEN_KEY = 'mse-auth-token';
const EXP_KEY = 'mse-auth-exp';
const API_BASE = ((import.meta as any).env?.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function getToken(): string | null {
  const exp = Number(localStorage.getItem(EXP_KEY) || 0);
  if (!exp || Date.now() > exp) return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXP_KEY);
}

export function isAuthed(): boolean {
  return !!getToken();
}

export async function login(passcode: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Incorrect passcode. Please try again.');
    throw new Error(`Login failed (${res.status}). Check that the backend is deployed and VITE_API_BASE_URL is set.`);
  }
  const data = await res.json();
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(EXP_KEY, String(data.expiresAt));
}

export function logout() {
  clearToken();
}
