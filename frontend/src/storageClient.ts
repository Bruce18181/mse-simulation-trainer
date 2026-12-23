// Replaces the Quick Suite runtime-lib's private Page Storage (putPrivateItem /
// getPrivateItem / listPrivateItems) for a standalone deployment. Same call shapes, so
// storage.ts / identity.ts ported with only their import line changed. Each browser gets a
// random device ID (stored in localStorage, sent as the X-Device-Id header) which the backend
// uses to scope records -- same isolation the original app got from the signed-in Quick user,
// just per-device instead of per-account since this deployment has no individual logins.
import { getToken, clearToken } from './auth';

export class PageStorageError extends Error {}

const API_BASE = ((import.meta as any).env?.VITE_API_BASE_URL || '').replace(/\/$/, '');

function deviceId(): string {
  let id = localStorage.getItem('mse-device-id');
  if (!id) {
    id = (crypto as any).randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem('mse-device-id', id);
  }
  return id;
}

async function call(path: string, options: RequestInit = {}) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Id': deviceId(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) {
    clearToken();
    throw new PageStorageError('Your session has expired. Please refresh and log in again.');
  }
  if (!res.ok) {
    let msg = `Storage request failed (${res.status})`;
    try { const j = await res.json(); if (j?.error) msg = j.error; } catch { /* ignore */ }
    throw new PageStorageError(msg);
  }
  return res.json();
}

export const putPrivateItem = ({ tableName, key, value }: { tableName: string; key: string; value: string }) =>
  call('/api/storage/put', { method: 'POST', body: JSON.stringify({ table: tableName, key, value }) });

export const getPrivateItem = ({ tableName, key }: { tableName: string; key: string }) =>
  call(`/api/storage/get?table=${encodeURIComponent(tableName)}&key=${encodeURIComponent(key)}`);

export const listPrivateItems = ({ tableName, sortOrder }: { tableName: string; sortOrder?: 'ASC' | 'DESC' }) =>
  call(`/api/storage/list?table=${encodeURIComponent(tableName)}${sortOrder ? `&sortOrder=${sortOrder}` : ''}`);
