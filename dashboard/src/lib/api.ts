/** Klien tipis untuk backend /api. Bila backend tidak ada, aplikasi tetap jalan dengan data simulasi lokal. */
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

let token: Promise<string | null> = Promise.resolve(null)

/** Minta token demo untuk peran terpilih. Penerbitan token demo bisa dimatikan di server (DEMO_MODE=false). */
export function setApiRole(role: string) {
  token = fetch('/api/auth/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role }) })
    .then(r => (r.ok ? r.json() : Promise.reject(new ApiError(r.status, 'Token ditolak'))))
    .then(j => j.token as string)
    .catch(() => null)
  return token
}

export async function probe(): Promise<boolean> {
  try {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 2500)
    const r = await fetch('/api/health', { signal: ctl.signal })
    clearTimeout(t)
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return false
    return (await r.json()).ok === true
  } catch { return false }
}

export async function call<T = any>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown): Promise<T> {
  const tk = await token
  const res = await fetch(`/api${path}`, {
    method,
    headers: { ...(tk ? { authorization: `Bearer ${tk}` } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, json?.error?.message ?? `Permintaan gagal (${res.status})`)
  return json as T
}
