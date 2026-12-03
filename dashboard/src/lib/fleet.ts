import type { LngLat } from './geo'
import { ROUTES, WEIGH_FROM_END_M } from './routes'
import { tpsById, trukById } from './data'

/** Simulasi armada dari baris D4 hari terpilih. Satu "jam" (menit sejak 00:00) menggerakkan semua truk. */
export const CLOCK_START = 6 * 60 + 20
export const CLOCK_END = 17 * 60 + 30
const V_LOADED = 28 // km/jam, bermuatan
const V_EMPTY = 38 // km/jam, kosong
const T_WEIGH = 3 // menit di timbangan
const T_DUMP = 3 // menit membongkar

const R = Math.PI / 180
export const dist = (a: LngLat, b: LngLat) => Math.hypot((b[0] - a[0]) * R * Math.cos(((a[1] + b[1]) / 2) * R), (b[1] - a[1]) * R) * 6371000
export const bearingTo = (a: LngLat, b: LngLat) => {
  const y = Math.sin((b[0] - a[0]) * R) * Math.cos(b[1] * R)
  const x = Math.cos(a[1] * R) * Math.sin(b[1] * R) - Math.sin(a[1] * R) * Math.cos(b[1] * R) * Math.cos((b[0] - a[0]) * R)
  return ((Math.atan2(y, x) / R) + 360) % 360
}

export interface Line { pts: LngLat[]; cum: number[]; len: number }
const lineCache = new Map<string, Line>()
export function lineOf(base: string): Line {
  let l = lineCache.get(base)
  if (!l) {
    const pts = ROUTES[base] ?? ROUTES['Sukun']
    const cum = [0]
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]))
    l = { pts, cum, len: cum[cum.length - 1] }
    lineCache.set(base, l)
  }
  return l
}
export function at(l: Line, m: number): { p: LngLat; bearing: number } {
  const d = Math.max(0, Math.min(l.len, m))
  let lo = 0, hi = l.cum.length - 1
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (l.cum[mid] <= d) lo = mid; else hi = mid }
  const a = l.pts[lo], b = l.pts[hi], seg = l.cum[hi] - l.cum[lo] || 1, f = (d - l.cum[lo]) / seg
  return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], bearing: bearingTo(a, b) }
}

export type Phase = 'jalan' | 'timbang' | 'bongkar' | 'kembali'
export interface Trip {
  id: string; base: string; tpsName: string; truckId: string; plate: string; neto: number; scanned: boolean
  line: Line; weighAt: number // meter dari awal rute
  tDepart: number; tWeigh: number; tDump: number; tBack: number; tEnd: number; // menit
}
export interface RowLike { id: string; time: string; truckId: string; plate: string; tpsId: string; neto: number; scanned: boolean }

export const baseOf = (tpsName: string) => tpsName.replace(/^TPS /, '').replace(/ II$/, '')

export function buildTrips(rows: RowLike[]): Trip[] {
  return rows.map(r => {
    const tps = tpsById(r.tpsId); const base = baseOf(tps.name)
    const line = lineOf(base)
    const weighAt = Math.max(0, line.len - WEIGH_FROM_END_M)
    const [h, m] = r.time.split(':').map(Number); const tWeigh = h * 60 + m
    const mLoaded = (v: number, meters: number) => (meters / 1000 / v) * 60
    const tDepart = tWeigh - mLoaded(V_LOADED, weighAt)
    const tDump = tWeigh + T_WEIGH + mLoaded(V_LOADED, WEIGH_FROM_END_M)
    const tBack = tDump + T_DUMP
    const tEnd = tBack + mLoaded(V_EMPTY, line.len)
    return { id: r.id, base, tpsName: tps.name, truckId: r.truckId, plate: r.plate || trukById(r.truckId)?.plat || '', neto: r.neto, scanned: r.scanned, line, weighAt, tDepart, tWeigh, tDump, tBack, tEnd }
  }).sort((a, b) => a.tWeigh - b.tWeigh)
}

export interface Pos { trip: Trip; phase: Phase; p: LngLat; bearing: number; loaded: boolean }
export function positionOf(t: Trip, now: number): Pos | null {
  if (now < t.tDepart || now > t.tEnd) return null
  if (now < t.tWeigh) { const k = (now - t.tDepart) / (t.tWeigh - t.tDepart); const a = at(t.line, t.weighAt * k); return { trip: t, phase: 'jalan', ...a, loaded: true } }
  if (now < t.tWeigh + T_WEIGH) { const a = at(t.line, t.weighAt); return { trip: t, phase: 'timbang', ...a, loaded: true } }
  if (now < t.tDump) { const k = (now - t.tWeigh - T_WEIGH) / (t.tDump - t.tWeigh - T_WEIGH); const a = at(t.line, t.weighAt + (t.line.len - t.weighAt) * k); return { trip: t, phase: 'jalan', ...a, loaded: true } }
  if (now < t.tBack) { const a = at(t.line, t.line.len); return { trip: t, phase: 'bongkar', ...a, loaded: true } }
  const k = (now - t.tBack) / (t.tEnd - t.tBack); const a = at(t.line, t.line.len * (1 - k))
  return { trip: t, phase: 'kembali', p: a.p, bearing: (a.bearing + 180) % 360, loaded: false }
}

/** Tonase tercatat di jembatan timbang dan sudah dibongkar sampai menit `now`. */
export function tonnageAt(trips: Trip[], now: number) {
  let weighed = 0, dumped = 0, nW = 0, nD = 0
  for (const t of trips) { if (now >= t.tWeigh + T_WEIGH) { weighed += t.neto; nW++ } if (now >= t.tBack) { dumped += t.neto; nD++ } }
  return { weighed, dumped, nWeighed: nW, nDumped: nD }
}
export const fmtClock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`

/** Truk tugas angkut dari admin: TPA ke TPS (kosong), memuat, lalu kembali ke TPA (bermuatan). Detik nyata. */
export const DISPATCH = { go: 8, load: 3, back: 8 } as const
export const DISPATCH_TOTAL = DISPATCH.go + DISPATCH.load + DISPATCH.back
export type DispatchPhase = 'menuju' | 'memuat' | 'kembali'
export function dispatchPos(base: string, t0: number, nowMs: number): { p: LngLat; bearing: number; phase: DispatchPhase } | null {
  const l = lineOf(base); const e = (nowMs - t0) / 1000
  if (e < 0 || e > DISPATCH_TOTAL) return null
  if (e < DISPATCH.go) { const a = at(l, l.len * (1 - e / DISPATCH.go)); return { p: a.p, bearing: (a.bearing + 180) % 360, phase: 'menuju' } }
  if (e < DISPATCH.go + DISPATCH.load) { const a = at(l, 0); return { p: a.p, bearing: (a.bearing + 180) % 360, phase: 'memuat' } }
  const k = (e - DISPATCH.go - DISPATCH.load) / DISPATCH.back; const a = at(l, l.len * k)
  return { p: a.p, bearing: a.bearing, phase: 'kembali' }
}
