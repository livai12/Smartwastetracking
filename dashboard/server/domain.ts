import { DEFAULT_THR, DIST_KOSONG, DIST_PENUH, KECS, KEC_INFO, KAPASITAS_TPA, REDUKSI_HULU, TIMBULAN, deviceAlerts, tpaLevel, type Device, type Kec, type Thresholds } from '../src/lib/data.js'
import type { Queryable } from './db.js'
import { dayOf, hhmm } from './time.js'

export class HttpError extends Error {
  constructor(public status: 400 | 401 | 403 | 404 | 409 | 422 | 503, public code: string, message: string) { super(message) }
}

const r2 = (n: number) => Math.round(n * 100) / 100

/* ------------------------------ Perangkat ------------------------------ */
export const mapDevice = (r: any): Device => ({
  id: r.id, devEui: r.dev_eui, name: r.name, kec: r.kec, type: r.type, tpsId: r.tps_id ?? undefined,
  lng: r.lng, lat: r.lat, fill: r.fill, battV: r.batt_v, rssi: r.rssi, snr: r.snr, lastSeenAt: r.last_seen_at,
  intervalMin: r.interval_min, gw: r.gw, weights: r.weights ?? undefined,
})
export const listDevices = async (q: Queryable) => (await q.query('SELECT * FROM devices ORDER BY id')).map(mapDevice)

export async function getSettings(q: Queryable): Promise<Thresholds> {
  const [r] = await q.query<{ value: Thresholds }>("SELECT value FROM settings WHERE key = 'thresholds'")
  return { ...DEFAULT_THR, ...(r?.value ?? {}) }
}

export async function pushEvent(q: Queryable, level: 'info' | 'warn' | 'alert', text: string, ts = Date.now()) {
  await q.query('INSERT INTO events (ts, level, text) VALUES ($1, $2, $3)', [ts, level, text])
}

/** Jarak sensor ultrasonik (mm) menjadi persen isi, memakai kalibrasi kosong/penuh dari prototipe. */
export const fillFromMm = (mm: number) => {
  const cm = mm / 10
  return Math.max(0, Math.min(100, ((DIST_KOSONG - cm) / (DIST_KOSONG - DIST_PENUH)) * 100))
}

/* --------------------------- Tugas angkut (Kirim truk) --------------------------- */
const num = (v: string | undefined, d: number) => (v && Number.isFinite(+v) ? +v : d)
export const dispatchTimes = () => ({ emptyS: num(process.env.DISPATCH_EMPTY_S, 11), doneS: num(process.env.DISPATCH_DONE_S, 19) })

/** Kemajuan tugas dihitung dari waktu sekarang saat dibaca, jadi tidak butuh proses latar belakang (cocok untuk serverless). */
export async function settleTasks(q: Queryable, now = Date.now()) {
  const { emptyS, doneS } = dispatchTimes()
  const open = await q.query<{ id: number; device_id: string; t0: number; emptied: boolean }>('SELECT id, device_id, t0, emptied FROM tasks WHERE NOT done')
  for (const t of open) {
    const e = (now - t.t0) / 1000
    if (e >= emptyS && !t.emptied) {
      const won = await q.query('UPDATE tasks SET emptied = true WHERE id = $1 AND NOT emptied RETURNING id', [t.id])
      if (won.length) {
        const [d] = await q.query<{ name: string }>('UPDATE devices SET fill = 6, last_seen_at = $2 WHERE id = $1 RETURNING name', [t.device_id, now])
        await pushEvent(q, 'info', `${d?.name ?? t.device_id} dikosongkan oleh truk angkut. Sensor akan mengirim keterisian baru.`, now)
      }
    }
    if (e >= doneS) await q.query('UPDATE tasks SET done = true, emptied = true WHERE id = $1', [t.id])
  }
}

/* ------------------------------ Hari & neraca ------------------------------ */
/** Hari tanpa baris `daily` (database hidup melewati hari seed) memakai angka dasar DLH sebagai estimasi simulasi. */
export async function ensureDay(q: Queryable, day: string) {
  const split = Object.fromEntries(KECS.map(k => [k, r2(REDUKSI_HULU * KEC_INFO[k].share)]))
  await q.query('INSERT INTO daily (day, timbulan, hulu, kec_hulu) VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (day) DO NOTHING', [day, TIMBULAN, REDUKSI_HULU, JSON.stringify(split)])
}
export async function latestDay(q: Queryable): Promise<string> {
  const [r] = await q.query<{ d: string }>("SELECT to_char(max(day), 'YYYY-MM-DD') AS d FROM daily")
  const today = dayOf(Date.now())
  return r?.d && r.d > today ? r.d : today
}

export interface RecRow {
  id: string; time: string; truckId: string; plate: string; tpsId: string | null; bruto: number; tara: number; neto: number
  scanned: boolean; manual: boolean; status: 'cocok' | 'tanpa-ritasi'; tpsAsal: { id: string; name: string; kec: Kec } | null; selisih: number
}

export async function computeBalance(q: Queryable, day: string) {
  await ensureDay(q, day)
  const [d] = await q.query<any>('SELECT timbulan, hulu, kec_hulu FROM daily WHERE day = $1', [day])
  const [extra] = await q.query<{ kg: number }>("SELECT coalesce(sum(kg), 0) AS kg FROM hulu_weighings WHERE day = $1 AND kategori <> 'residu'", [day])
  const rows = (await q.query<any>(
    `SELECT w.*, t.plate, r.tps_id AS rit_tps, o.name AS rit_name, o.kec AS rit_kec
       FROM tpa_weighings w
       JOIN trucks t ON t.id = w.truck_id
       LEFT JOIN rit r ON r.id = w.rit_id
       LEFT JOIN tps o ON o.id = r.tps_id
      WHERE w.day = $1 ORDER BY w.ts`, [day])).map((w): RecRow => {
    const ok = w.rit_id != null
    return {
      id: w.id, time: hhmm(w.ts), truckId: w.truck_id, plate: w.plate, tpsId: w.tps_id, bruto: w.bruto, tara: w.tara, neto: w.neto,
      scanned: ok, manual: w.manual, status: ok ? 'cocok' : 'tanpa-ritasi',
      tpsAsal: ok ? { id: w.rit_tps, name: w.rit_name, kec: w.rit_kec } : null, selisih: ok ? 0 : w.neto,
    }
  })
  const kecOf = Object.fromEntries((await q.query<{ id: string; kec: Kec }>('SELECT id, kec FROM tps')).map(t => [t.id, t.kec]))
  const tpa = r2(rows.reduce((a, r) => a + r.neto, 0))
  const hulu = r2(d.hulu + extra.kg / 1000)
  const tanpaRitasi = r2(rows.reduce((a, r) => a + r.selisih, 0))
  const perKec = KECS.map(k => {
    const timbulan = d.timbulan * KEC_INFO[k].share
    const masuk = rows.filter(r => r.tpsId && kecOf[r.tpsId] === k).reduce((a, r) => a + r.neto, 0)
    return { kec: k, timbulan: r2(timbulan), hulu: d.kec_hulu[k] ?? 0, tpa: r2(masuk), residu: r2((masuk / timbulan) * 100) }
  })
  const lv = tpaLevel(tpa)
  return {
    day, timbulan: d.timbulan as number, hulu, tpa, selisih: r2(d.timbulan - hulu - tpa), tanpaRitasi,
    kapasitasTpa: KAPASITAS_TPA, bebanTpa: { level: lv.level, label: lv.label, pct: r2(lv.pct) }, perKec, rows,
  }
}

/* --------------------------------- Peringatan --------------------------------- */
export interface AlertItem { id: string; sev: 1 | 2 | 3; kind: 'tpa' | 'penuh' | 'baterai' | 'senyap' | 'sinyal' | 'rit'; title: string; detail: string; devId?: string }

export function buildAlerts(devices: Device[], thr: Thresholds, bal: { tpa: number; tanpaRitasi: number; rows: RecRow[] }, now = Date.now()): AlertItem[] {
  const out: AlertItem[] = []
  const lv = tpaLevel(bal.tpa)
  if (lv.level !== 'normal') out.push({ id: 'tpa', sev: lv.level === 'siaga' ? 2 : 3, kind: 'tpa', title: `Beban TPA ${Math.round(lv.pct)}% dari kapasitas`, detail: `${bal.tpa.toFixed(1)} t masuk hari ini. ${lv.label}.` })
  for (const d of devices) {
    for (const a of deviceAlerts(d, now, thr)) {
      if (a.kind === 'penuh') out.push({ id: `${d.id}-penuh`, sev: 3, kind: 'penuh', title: `${d.name} hampir penuh`, detail: a.text, devId: d.id })
      else if (a.kind === 'senyap') out.push({ id: `${d.id}-senyap`, sev: 2, kind: 'senyap', title: `${d.name} tidak mengirim data`, detail: a.text, devId: d.id })
      else out.push({ id: `${d.id}-${a.kind}`, sev: 1, kind: a.kind, title: `${d.name}: ${a.kind === 'baterai' ? 'baterai rendah' : 'sinyal lemah'}`, detail: a.text, devId: d.id })
    }
  }
  const n = bal.rows.filter(r => r.status === 'tanpa-ritasi' && !r.manual).length
  if (bal.tanpaRitasi > 0 && n > 0) out.push({ id: 'rit', sev: 2, kind: 'rit', title: `${n} rit tanpa scan QR`, detail: `${bal.tanpaRitasi.toFixed(1)} t di jembatan timbang belum tertaut ke TPS asal.` })
  return out.sort((a, b) => b.sev - a.sev)
}

/* ------------------------------ Penautan rit ↔ timbang ------------------------------ */
/** Tautkan timbangan TPA yang belum punya rit dengan rit tujuan TPA dari truk yang sama pada hari yang sama. */
export async function linkWeighing(q: Queryable, w: { id: string; day: string; truckId: string }): Promise<string | null> {
  const [r] = await q.query<{ id: string }>(
    `SELECT id FROM rit r WHERE r.day = $1 AND r.truck_id = $2 AND r.tujuan = 'TPA'
        AND NOT EXISTS (SELECT 1 FROM tpa_weighings x WHERE x.rit_id = r.id) ORDER BY r.ts LIMIT 1`, [w.day, w.truckId])
  if (!r) return null
  await q.query('UPDATE tpa_weighings SET rit_id = $2 WHERE id = $1 AND rit_id IS NULL', [w.id, r.id])
  return r.id
}
export async function linkRit(q: Queryable, r: { id: string; day: string; truckId: string }): Promise<string | null> {
  const [w] = await q.query<{ id: string }>(
    'SELECT id FROM tpa_weighings WHERE day = $1 AND truck_id = $2 AND rit_id IS NULL ORDER BY ts LIMIT 1', [r.day, r.truckId])
  if (!w) return null
  await q.query('UPDATE tpa_weighings SET rit_id = $2 WHERE id = $1 AND rit_id IS NULL', [w.id, r.id])
  return w.id
}
