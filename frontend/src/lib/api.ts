import type { Session } from './types';

const BASE = '/api';

let accessToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

/** The access token lives in memory only (never localStorage): an XSS bug cannot exfiltrate a long-lived secret. */
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};
export const setSessionExpiredHandler = (fn: (() => void) | null) => {
  onSessionExpired = fn;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | string[] | null | undefined>;

export function toQuery(query?: Query): string {
  if (!query) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    p.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
  /** false = never attach the bearer token / never try to refresh (login, reset, ...) */
  auth?: boolean;
}

function send(path: string, o: Options): Promise<Response> {
  const headers: Record<string, string> = {};
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken && o.auth !== false) headers.Authorization = `Bearer ${accessToken}`;
  return fetch(`${BASE}${path}${toQuery(o.query)}`, {
    method: o.method ?? 'GET',
    headers,
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
    credentials: 'include',
    signal: o.signal,
  });
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const isJson = (res.headers.get('content-type') ?? '').includes('json');
  const data = isJson ? await res.json() : await res.text();
  if (!res.ok) {
    const body = (isJson ? data : {}) as { message?: string; details?: unknown };
    throw new ApiError(res.status, body.message ?? res.statusText, body.details);
  }
  if (!isJson) {
    throw new ApiError(502, 'API server is not reachable');
  }
  return data as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function doRefresh(): Promise<Session | null> {
  const run = async (): Promise<Session | null> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include', headers: { 'X-PF-CSRF': '1' } });
        const isJson = (res.headers.get('content-type') ?? '').includes('json');
        if (res.ok && isJson) {
          const data = (await res.json()) as Session;
          accessToken = data.accessToken;
          return data;
        }
        if (res.status === 401 && attempt === 0) {
          await sleep(400); // another tab may be rotating the cookie right now; retry once with the new one
          continue;
        }
        return null;
      } catch {
        return null;
      }
    }
    return null;
  };
  // Serialise refreshes across tabs so refresh-token rotation never races itself.
  const locks = (navigator as Navigator & { locks?: LockManager }).locks;
  return locks ? locks.request('pf-refresh', run) : run();
}

let inflight: Promise<Session | null> | null = null;
/** Single-flight: many parallel 401s trigger exactly one refresh. */
export function refreshSession(): Promise<Session | null> {
  inflight ??= doRefresh().finally(() => {
    inflight = null;
  });
  return inflight;
}

export async function api<T = unknown>(path: string, o: Options = {}): Promise<T> {
  let res = await send(path, o);
  if (res.status === 401 && o.auth !== false && !path.startsWith('/auth/')) {
    const session = await refreshSession();
    if (session) res = await send(path, o);
    else onSessionExpired?.();
  }
  return parse<T>(res);
}

export function login(email: string, password: string) {
  return api<Session>('/auth/login', { method: 'POST', body: { email, password }, auth: false }).then((s) => {
    accessToken = s.accessToken;
    return s;
  });
}

export async function logout() {
  try {
    await fetch(`${BASE}/auth/logout`, { method: 'POST', credentials: 'include', headers: { 'X-PF-CSRF': '1' } });
  } finally {
    accessToken = null;
  }
}

/** Authenticated file download (a plain <a href> cannot send the bearer token). */
export async function downloadFile(path: string, query?: Query) {
  let res = await send(path, { query });
  if (res.status === 401 && (await refreshSession())) res = await send(path, { query });
  if (!res.ok) await parse(res); // throws ApiError
  const disposition = res.headers.get('content-disposition') ?? '';
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? 'export.csv';
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
