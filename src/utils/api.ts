import type { IndexEntry, SkySheetDoc, WebManifest } from '../types';

export interface AuthSession {
  baseUrl: string;
  token: string;
  username: string;
}

const SESSION_KEY = 'heurix_sheet_library_session_v1';
const DEVICE_KEY = 'heurix_device_id_v1';

export function getOrCreateDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function loadSavedSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  if (!session) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function loginWorker(baseUrl: string, username: string, password: string): Promise<AuthSession> {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const res = await fetch(`${cleanBase}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username.trim(), password, deviceId: getOrCreateDeviceId() }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  const data = (await res.json()) as { token: string; username: string };
  return { baseUrl: cleanBase, token: data.token, username: data.username };
}

async function fetchAuthJson<T>(session: AuthSession, relPath: string): Promise<T> {
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(`${session.baseUrl}/files/${encoded}`, {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  if (res.status === 401) throw new Error('SESSION_EXPIRED');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export function fetchManifest(session: AuthSession): Promise<WebManifest> {
  return fetchAuthJson<WebManifest>(session, 'web_index/manifest.json');
}

export function fetchFreeIndex(session: AuthSession): Promise<IndexEntry[]> {
  return fetchAuthJson<IndexEntry[]>(session, 'web_index/index_free.json');
}

export function fetchChunk(session: AuthSession, chunkFile: string): Promise<IndexEntry[]> {
  return fetchAuthJson<IndexEntry[]>(session, `web_index/${chunkFile}`);
}

export async function fetchSheetRawText(session: AuthSession, relPath: string): Promise<string> {
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(`${session.baseUrl}/files/${encoded}`, {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  if (res.status === 401) throw new Error('SESSION_EXPIRED');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

export async function fetchSheetDoc(session: AuthSession, relPath: string): Promise<{ raw: string; doc: SkySheetDoc }> {
  const raw = await fetchSheetRawText(session, relPath);
  const parsed = JSON.parse(raw);
  const doc = Array.isArray(parsed) ? parsed[0] : parsed;
  return { raw, doc };
}
