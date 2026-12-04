import { createHmac, timingSafeEqual } from 'node:crypto'

export const ROLE_IDS = ['admin', 'operator', 'pengelola', 'petugas', 'kader', 'warga', 'pimpinan'] as const
export type Role = (typeof ROLE_IDS)[number]

/** Izin per peran. Harus sejalan dengan ROLES di src/lib/store.tsx (diuji di server/test). */
export const PERMS = {
  monitor: ['admin', 'operator', 'pengelola', 'pimpinan', 'petugas'],
  report: ['admin', 'operator', 'pengelola', 'pimpinan'],
  timbang: ['admin', 'operator'],
  hulu: ['admin', 'pengelola'],
  rit: ['admin', 'petugas'],
  ambang: ['admin'],
  dispatch: ['admin'],
  setoran: ['admin', 'kader'],
  wargaRead: ['admin', 'kader', 'warga'],
} as const satisfies Record<string, readonly Role[]>
export type Perm = keyof typeof PERMS

export const can = (role: Role, perm: Perm) => (PERMS[perm] as readonly Role[]).includes(role)

const TTL_S = 8 * 3600
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url')

export function secret(): string | null {
  return process.env.AUTH_SECRET || (process.env.NODE_ENV === 'production' ? null : 'dev-secret-jangan-dipakai-di-produksi')
}

export function signToken(role: Role, key: string, now = Date.now()): string {
  const body = b64(JSON.stringify({ role, exp: Math.floor(now / 1000) + TTL_S }))
  return `${body}.${b64(createHmac('sha256', key).update(body).digest())}`
}

export function verifyToken(token: string, key: string, now = Date.now()): Role | null {
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  const want = createHmac('sha256', key).update(body).digest()
  const got = Buffer.from(sig, 'base64url')
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString())
    if (typeof p.exp !== 'number' || p.exp * 1000 < now) return null
    return (ROLE_IDS as readonly string[]).includes(p.role) ? (p.role as Role) : null
  } catch { return null }
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
