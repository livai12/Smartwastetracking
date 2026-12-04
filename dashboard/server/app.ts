import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { randomUUID } from 'node:crypto'
import { z, ZodError } from 'zod'
import {
  BATAS_HARIAN, GATEWAYS, KAPASITAS_TPA, KECS, KEC_INFO, POIN_RATE, TARGET_RESIDU, TOTAL_TPS, TOTAL_TRUK, tpaLevel,
} from '../src/lib/data.js'
import { ROLE_IDS, can, safeEqual, secret, signToken, verifyToken, type Perm, type Role } from './auth.js'
import type { Db, Queryable } from './db.js'
import {
  HttpError, buildAlerts, computeBalance, fillFromMm, getSettings, latestDay, linkRit, linkWeighing, listDevices, pushEvent, settleTasks, ensureDay, mapDevice,
} from './domain.js'
import { migrateAndSeed } from './seed.js'
import { dayOf, isDay } from './time.js'

type Env = { Variables: { role: Role } }

const MAX_FUTURE_MS = 5 * 60_000
const MAX_PAST_MS = 7 * 86400_000

/* ------------------------------ Skema validasi ------------------------------ */
const id = z.string().trim().min(1).max(64)
const ritIn = z.object({
  id: id.optional(), truckId: id, tpsId: id, tujuan: z.enum(['TPA', 'TPS3R', 'PDU']),
  foto: z.boolean().default(false), ts: z.number().finite().optional(), offlineCreated: z.boolean().default(false),
})
const tpaIn = z.object({ truckId: id, bruto: z.number().finite(), tara: z.number().finite().optional(), tpsId: id.optional(), ts: z.number().finite().optional() })
const huluIn = z.object({ deviceId: id, kategori: z.enum(['organik', 'anorganik', 'residu']), kg: z.number().finite().gt(0).max(5000) })
const settingsIn = z.object({
  fill: z.number().min(50).max(100), batt: z.number().min(2.5).max(3.6), silentH: z.number().int().min(1).max(72),
}).partial().refine(v => Object.keys(v).length > 0, 'Isi minimal satu ambang.')
const setoranIn = z.object({ kategori: z.enum(['anorganik', 'organik']), kg: z.number().finite().gt(0).max(500), lokasi: z.string().trim().min(1).max(100) })
const uplinkIn = z.object({
  deviceInfo: z.object({ devEui: z.string().trim().min(8).max(32) }).passthrough(),
  time: z.string().optional(),
  fCnt: z.number().int().nonnegative().optional(),
  rxInfo: z.array(z.object({ rssi: z.number().optional(), snr: z.number().optional() }).passthrough()).optional(),
  object: z.record(z.string(), z.unknown()).optional(),
}).passthrough()

const pick = (o: Record<string, unknown> | undefined, ...keys: string[]): unknown => {
  if (!o) return undefined
  const lower = Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v]))
  for (const k of keys) if (lower[k] !== undefined) return lower[k]
  return undefined
}
const asNum = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN)

export function createApp(db: Db) {
  const app = new Hono<Env>().basePath('/api')
  app.use('*', bodyLimit({ maxSize: 256 * 1024, onError: c => c.json({ error: { code: 'terlalu_besar', message: 'Isi permintaan melebihi 256 KB.' } }, 413) }))
  app.use('*', async (c, next) => { await next(); c.header('Cache-Control', 'no-store'); c.header('X-Content-Type-Options', 'nosniff') })

  app.onError((e, c) => {
    if (e instanceof HttpError) return c.json({ error: { code: e.code, message: e.message } }, e.status)
    if (e instanceof ZodError) return c.json({ error: { code: 'tidak_valid', message: e.issues.map(i => `${i.path.join('.') || 'isi'}: ${i.message}`).join('; ') } }, 422)
    if (e instanceof SyntaxError) return c.json({ error: { code: 'json_rusak', message: 'Isi permintaan bukan JSON yang valid.' } }, 400)
    console.error(e)
    return c.json({ error: { code: 'galat_server', message: 'Terjadi kesalahan di server.' } }, 500)
  })
  app.notFound(c => c.json({ error: { code: 'tidak_ada', message: 'Endpoint tidak ditemukan.' } }, 404))

  const need = (perm: Perm | 'any'): MiddlewareHandler<Env> => async (c, next) => {
    const key = secret()
    if (!key) throw new HttpError(503, 'auth_belum_diatur', 'AUTH_SECRET belum diatur di server.')
    const h = c.req.header('authorization') ?? ''
    const role = h.startsWith('Bearer ') ? verifyToken(h.slice(7), key) : null
    if (!role) throw new HttpError(401, 'belum_masuk', 'Token tidak ada, rusak, atau kedaluwarsa.')
    if (perm !== 'any' && !can(role, perm)) throw new HttpError(403, 'dilarang', `Peran ${role} tidak boleh melakukan ini.`)
    c.set('role', role)
    await next()
  }
  const body = async <T extends z.ZodType>(c: Context, s: T): Promise<z.infer<T>> => s.parse(await c.req.json())
  const dayParam = async (c: Context) => {
    const d = c.req.query('date')
    if (d === undefined) return latestDay(db)
    if (!isDay(d)) throw new HttpError(422, 'tanggal_tidak_valid', 'Format tanggal harus YYYY-MM-DD.')
    return d
  }

  /* --------------------------------- Umum --------------------------------- */
  app.get('/health', async c => {
    await db.query('SELECT 1')
    return c.json({ ok: true, storage: db.kind, time: Date.now() })
  })

  app.post('/auth/token', async c => {
    if (process.env.DEMO_MODE === 'false') throw new HttpError(403, 'dilarang', 'Penerbitan token demo dimatikan.')
    const key = secret()
    if (!key) throw new HttpError(503, 'auth_belum_diatur', 'AUTH_SECRET belum diatur di server.')
    const { role } = await body(c, z.object({ role: z.enum(ROLE_IDS) }))
    return c.json({ token: signToken(role, key), role, expiresInS: 8 * 3600, demo: true })
  })

  app.get('/master', need('any'), async c => {
    const [tps, trucks] = await Promise.all([db.query('SELECT id, name, kec FROM tps ORDER BY id'), db.query('SELECT id, plate, tara FROM trucks ORDER BY id')])
    return c.json({
      tps, trucks, gateways: GATEWAYS,
      kecamatan: KECS.map(k => ({ kec: k, share: KEC_INFO[k].share, density: KEC_INFO[k].density })),
      konstanta: { kapasitasTpa: KAPASITAS_TPA, targetResidu: TARGET_RESIDU, totalTps: TOTAL_TPS, totalTruk: TOTAL_TRUK, poinRate: POIN_RATE, batasPoinHarian: BATAS_HARIAN },
    })
  })

  /* ------------------------ Perangkat dan telemetri (D1, D2) ------------------------ */
  app.get('/devices', need('monitor'), async c => {
    await settleTasks(db)
    return c.json({ devices: await listDevices(db), now: Date.now() })
  })

  app.get('/devices/:id/telemetry', need('monitor'), async c => {
    const limit = Math.min(500, Math.max(1, Number(c.req.query('limit') ?? 100) || 100))
    const rows = await db.query('SELECT ts, f_cnt AS "fCnt", fill, batt_v AS "battV", rssi, snr, weights FROM telemetry WHERE device_id = $1 ORDER BY ts DESC LIMIT $2', [c.req.param('id'), limit])
    return c.json({ telemetry: rows })
  })

  /** Penerima HTTP integration ChirpStack (event=up). Dilindungi kunci khusus, bukan token pengguna. */
  app.post('/ingest/chirpstack', async c => {
    const ingestKey = process.env.INGEST_KEY || (process.env.NODE_ENV === 'production' ? '' : 'dev-ingest-key')
    if (!ingestKey) throw new HttpError(503, 'ingest_nonaktif', 'INGEST_KEY belum diatur di server.')
    const given = c.req.header('x-ingest-key') ?? ''
    if (!safeEqual(given, ingestKey)) throw new HttpError(401, 'kunci_salah', 'Kunci ingest tidak valid.')
    const event = c.req.query('event')
    if (event && event !== 'up') return c.json({ ignored: true, event }, 202)

    const u = await body(c, uplinkIn)
    const now = Date.now()
    const ts = u.time ? Date.parse(u.time) : now
    if (Number.isNaN(ts)) throw new HttpError(422, 'waktu_tidak_valid', 'Field time bukan tanggal ISO yang valid.')
    if (ts > now + MAX_FUTURE_MS) throw new HttpError(422, 'waktu_di_masa_depan', 'Waktu uplink lebih dari 5 menit di depan jam server.')

    const eui = u.deviceInfo.devEui.toUpperCase()
    const [row] = await db.query('SELECT * FROM devices WHERE dev_eui = $1', [eui])
    if (!row) throw new HttpError(404, 'perangkat_tidak_terdaftar', `DevEUI ${eui} tidak ada di master perangkat.`)
    const dev = mapDevice(row)

    const o = u.object
    let fill: number | null = null
    let weights: { organik: number; anorganik: number; residu: number } | null = null
    if (dev.type === 'LDDS75') {
      const mm = asNum(pick(o, 'distance_mm', 'distance'))
      if (!Number.isFinite(mm) || mm < 0 || mm > 7500) throw new HttpError(422, 'jarak_tidak_valid', 'Jarak (mm) harus angka 0 sampai 7500.')
      fill = Math.round(fillFromMm(mm) * 10) / 10
    } else {
      const w = pick(o, 'weights') as Record<string, unknown> | undefined
      const cand = { organik: asNum(w?.organik), anorganik: asNum(w?.anorganik), residu: asNum(w?.residu) }
      if (!Object.values(cand).every(v => Number.isFinite(v) && v >= 0 && v <= 100_000)) throw new HttpError(422, 'berat_tidak_valid', 'weights.organik, anorganik, residu (kg) harus angka 0 sampai 100000.')
      weights = cand
    }
    const bRaw = pick(o, 'bat', 'bat_v', 'battery_v')
    const batt = bRaw === undefined ? null : asNum(bRaw)
    if (batt !== null && !(batt >= 2 && batt <= 4.5)) throw new HttpError(422, 'baterai_tidak_valid', 'Tegangan baterai harus 2 sampai 4,5 V.')
    const rx = (u.rxInfo ?? []).filter(r => typeof r.rssi === 'number').sort((a, b) => b.rssi! - a.rssi!)[0]

    const result = await db.tx(async q => {
      const ins = await q.query(
        `INSERT INTO telemetry (device_id, ts, f_cnt, fill, batt_v, rssi, snr, weights) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
         ON CONFLICT (device_id, f_cnt) DO NOTHING RETURNING id`,
        [dev.id, ts, u.fCnt ?? null, fill, batt, rx?.rssi ?? null, rx?.snr ?? null, weights ? JSON.stringify(weights) : null])
      if (!ins.length) return { duplicate: true, stateUpdated: false }
      if (ts < dev.lastSeenAt) return { duplicate: false, stateUpdated: false } // uplink terlambat: simpan riwayat, jangan timpa status terbaru
      const thr = await getSettings(q)
      await q.query(
        `UPDATE devices SET last_seen_at = $2, fill = coalesce($3, fill), batt_v = coalesce($4, batt_v), rssi = coalesce($5, rssi), snr = coalesce($6, snr), weights = coalesce($7::jsonb, weights) WHERE id = $1`,
        [dev.id, ts, fill, batt, rx?.rssi ?? null, rx?.snr ?? null, weights ? JSON.stringify(weights) : null])
      if (fill !== null && dev.fill < thr.fill && fill >= thr.fill) await pushEvent(q, 'alert', `${dev.name} mencapai ${Math.round(fill)}% (≥ ${thr.fill}%). Peringatan dibuat.`, ts)
      if (batt !== null && dev.battV >= thr.batt && batt < thr.batt) await pushEvent(q, 'warn', `${dev.name}: baterai ${batt.toFixed(2)} V (< ${thr.batt} V).`, ts)
      return { duplicate: false, stateUpdated: true }
    })
    return c.json({ ok: true, deviceId: dev.id, fill, ...result }, result.duplicate ? 200 : 201)
  })

  /* ------------------------------ Peringatan dan kejadian ------------------------------ */
  app.get('/alerts', need('monitor'), async c => {
    await settleTasks(db)
    const [devices, thr, bal] = await Promise.all([listDevices(db), getSettings(db), latestDay(db).then(d => computeBalance(db, d))])
    return c.json({ alerts: buildAlerts(devices, thr, bal) })
  })

  app.get('/events', need('monitor'), async c => {
    const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') ?? 40) || 40))
    return c.json({ events: await db.query('SELECT id, ts AS at, level, text FROM events ORDER BY id DESC LIMIT $1', [limit]) })
  })

  app.get('/settings', need('any'), async c => c.json({ settings: await getSettings(db) }))
  app.put('/settings', need('ambang'), async c => {
    const patch = await body(c, settingsIn)
    const next = { ...(await getSettings(db)), ...patch }
    await db.tx(async q => {
      await q.query(`INSERT INTO settings (key, value) VALUES ('thresholds', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = excluded.value`, [JSON.stringify(next)])
      await pushEvent(q, 'info', `Ambang diubah: isi ≥ ${next.fill}%, baterai < ${next.batt} V, senyap > ${next.silentH} jam.`)
    })
    return c.json({ settings: next })
  })

  /* ---------------------------------- Ritasi (D3) ---------------------------------- */
  async function insertRit(q: Queryable, input: z.infer<typeof ritIn>, now = Date.now()) {
    const ts = input.ts ?? now
    if (ts > now + MAX_FUTURE_MS) throw new HttpError(422, 'waktu_di_masa_depan', 'Waktu rit lebih dari 5 menit di depan jam server.')
    if (ts < now - MAX_PAST_MS) throw new HttpError(422, 'waktu_terlalu_lama', 'Rit lebih tua dari 7 hari tidak diterima.')
    const [truck] = await q.query('SELECT id FROM trucks WHERE id = $1', [input.truckId])
    if (!truck) throw new HttpError(422, 'truk_tidak_ada', `Truk ${input.truckId} tidak ada di master armada.`)
    const [tps] = await q.query<{ id: string; name: string }>('SELECT id, name FROM tps WHERE id = $1', [input.tpsId])
    if (!tps) throw new HttpError(422, 'tps_tidak_ada', `TPS ${input.tpsId} tidak ada di master wilayah.`)
    const ritId = input.id ?? `D3-${randomUUID()}`
    const day = dayOf(ts)
    const ins = await q.query('INSERT INTO rit (id, day, ts, truck_id, tps_id, tujuan, foto, offline_created) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING RETURNING id',
      [ritId, day, ts, input.truckId, input.tpsId, input.tujuan, input.foto, input.offlineCreated])
    if (!ins.length) return { id: ritId, duplicate: true, matchedWeighingId: null as string | null }
    let matched: string | null = null
    if (input.tujuan === 'TPA') {
      matched = await linkRit(q, { id: ritId, day, truckId: input.truckId })
      // Keterisian diperkirakan kembali rendah. Rit lama dari antrean offline tidak menimpa pembacaan sensor yang lebih baru.
      await q.query('UPDATE devices SET fill = 6 WHERE tps_id = $1 AND type = $2 AND last_seen_at <= $3', [input.tpsId, 'LDDS75', ts])
    }
    await pushEvent(q, 'info', `Ritasi ${input.truckId} dari ${tps.name} → ${input.tujuan} tersimpan.${matched ? ' Tertaut ke timbangan TPA.' : ''}`, now)
    return { id: ritId, duplicate: false, matchedWeighingId: matched }
  }

  app.post('/rit', need('rit'), async c => {
    const input = await body(c, ritIn)
    const r = await db.tx(q => insertRit(q, input))
    return c.json(r, r.duplicate ? 200 : 201)
  })
  app.post('/rit/sync', need('rit'), async c => {
    const { items } = await body(c, z.object({ items: z.array(ritIn.extend({ id })).min(1).max(200) }))
    const results = await db.tx(async q => {
      const out: object[] = []
      for (const it of items) out.push(await insertRit(q, { ...it, offlineCreated: true }))
      return out
    })
    return c.json({ results })
  })
  app.get('/rit', need('monitor'), async c => {
    const day = await dayParam(c)
    const rows = await db.query(
      `SELECT r.id, r.ts, r.truck_id AS "truckId", r.tps_id AS "tpsId", t.name AS "tpsName", r.tujuan, r.foto, r.offline_created AS "offlineCreated", r.note,
              EXISTS (SELECT 1 FROM tpa_weighings w WHERE w.rit_id = r.id) AS "tertimbang"
         FROM rit r JOIN tps t ON t.id = r.tps_id WHERE r.day = $1 ORDER BY r.ts DESC`, [day])
    return c.json({ day, rit: rows })
  })

  /* ------------------------------ Tonase TPA (D4) dan neraca ------------------------------ */
  app.post('/tpa/weighings', need('timbang'), async c => {
    const input = await body(c, tpaIn)
    const now = Date.now()
    const ts = input.ts ?? now
    if (ts > now + MAX_FUTURE_MS) throw new HttpError(422, 'waktu_di_masa_depan', 'Waktu timbang lebih dari 5 menit di depan jam server.')
    const [truck] = await db.query<{ id: string; tara: number }>('SELECT id, tara FROM trucks WHERE id = $1', [input.truckId])
    if (!truck) throw new HttpError(422, 'truk_tidak_ada', 'Pilih truk dari master armada.')
    const tara = input.tara ?? truck.tara
    if (!(tara > 0)) throw new HttpError(422, 'tara_tidak_valid', 'Berat tara harus lebih dari 0.')
    if (!(input.bruto > 0)) throw new HttpError(422, 'bruto_tidak_valid', 'Berat bruto harus lebih dari 0.')
    if (input.bruto <= tara) throw new HttpError(422, 'bruto_kurang_dari_tara', 'Berat bruto harus lebih besar dari tara.')
    if (input.bruto > 40) throw new HttpError(422, 'bruto_di_luar_rentang', 'Berat bruto di luar rentang wajar (maks 40 ton).')
    if (input.tpsId) {
      const [t] = await db.query('SELECT id FROM tps WHERE id = $1', [input.tpsId])
      if (!t) throw new HttpError(422, 'tps_tidak_ada', `TPS ${input.tpsId} tidak ada di master wilayah.`)
    }
    const neto = Math.round((input.bruto - tara) * 100) / 100
    const wid = `D4-man-${randomUUID()}`
    const day = dayOf(ts)
    const out = await db.tx(async q => {
      await ensureDay(q, day)
      await q.query('INSERT INTO tpa_weighings (id, day, ts, truck_id, bruto, tara, neto, tps_id, manual) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true)', [wid, day, ts, truck.id, input.bruto, tara, neto, input.tpsId ?? null])
      const ritId = await linkWeighing(q, { id: wid, day, truckId: truck.id })
      await pushEvent(q, 'info', `Input timbangan TPA: ${truck.id}, neto ${neto.toFixed(2)} ton. Beban TPA harian dihitung ulang.`, now)
      return ritId
    })
    return c.json({ id: wid, neto, day, status: out ? 'cocok' : 'tanpa-ritasi', ritId: out }, 201)
  })

  app.post('/hulu/weighings', need('hulu'), async c => {
    const input = await body(c, huluIn)
    const now = Date.now()
    const [dev] = await db.query<{ id: string; type: string }>('SELECT id, type FROM devices WHERE id = $1', [input.deviceId])
    if (!dev) throw new HttpError(404, 'perangkat_tidak_ada', 'Perangkat tidak ditemukan.')
    if (dev.type !== 'LCC01-LB') throw new HttpError(422, 'bukan_node_timbang', 'Penimbangan hulu hanya untuk node timbang LCC01-LB.')
    const day = dayOf(now)
    await db.tx(async q => {
      await ensureDay(q, day)
      await q.query('INSERT INTO hulu_weighings (day, ts, device_id, kategori, kg) VALUES ($1,$2,$3,$4,$5)', [day, now, dev.id, input.kategori, input.kg])
      await q.query(`UPDATE devices SET weights = jsonb_set(coalesce(weights, '{"organik":0,"anorganik":0,"residu":0}'::jsonb), ARRAY[$2::text], to_jsonb(coalesce((weights->>$2)::double precision, 0) + $3::double precision)), last_seen_at = $4 WHERE id = $1`, [dev.id, input.kategori, input.kg, now])
      await pushEvent(q, 'info', `Penimbangan hulu dicatat: ${input.kg} kg ${input.kategori} (${dev.id}).`, now)
    })
    return c.json({ ok: true, day }, 201)
  })

  app.get('/tpa/weighings', need('report'), async c => {
    const bal = await computeBalance(db, await dayParam(c))
    return c.json({ day: bal.day, weighings: bal.rows })
  })

  app.get('/balance', need('report'), async c => c.json(await computeBalance(db, await dayParam(c))))

  app.get('/reports/trend', need('report'), async c => {
    const days = Math.min(90, Math.max(1, Number(c.req.query('days') ?? 30) || 30))
    const rows = await db.query(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS day, d.timbulan,
              d.hulu + coalesce((SELECT sum(kg) FROM hulu_weighings h WHERE h.day = d.day AND h.kategori <> 'residu'), 0) / 1000 AS hulu,
              coalesce((SELECT sum(neto) FROM tpa_weighings w WHERE w.day = d.day), 0) AS tpa
         FROM daily d ORDER BY d.day DESC LIMIT $1`, [days])
    const trend = rows.reverse().map((r: any) => ({
      day: r.day, timbulan: r.timbulan, hulu: Math.round(r.hulu * 100) / 100, tpa: Math.round(r.tpa * 100) / 100,
      bebanPct: Math.round((r.tpa / KAPASITAS_TPA) * 1000) / 10, residuPct: Math.round((r.tpa / r.timbulan) * 1000) / 10,
    }))
    return c.json({ kapasitasTpa: KAPASITAS_TPA, targetResiduPct: TARGET_RESIDU, trend })
  })

  /** Data agregat untuk Portal Satu Data. Tanpa ID truk, plat, atau data warga. */
  app.get('/export/satudata', need('report'), async c => {
    const b = await computeBalance(db, await dayParam(c))
    const lv = tpaLevel(b.tpa)
    return c.json({
      dataset: 'neraca-sampah-harian-kota-malang', versi: 'backend-0.1', tanggal: b.day,
      klasifikasi_data: 'agregat (tanpa ID truk, plat, atau data warga)', status_data: 'data simulasi, belum diverifikasi DLH',
      kapasitas_rancang_tpa_ton: KAPASITAS_TPA, timbulan_ton: +b.timbulan.toFixed(2), reduksi_hulu_ton: +b.hulu.toFixed(2), masuk_tpa_ton: +b.tpa.toFixed(2),
      beban_tpa_persen: +lv.pct.toFixed(1), status_ambang: lv.label, selisih_tak_terlacak_neraca_ton: +Math.max(0, b.selisih).toFixed(2),
      tonase_tpa_tanpa_ritasi_ton: +b.tanpaRitasi.toFixed(2), rasio_residu_persen: +((b.tpa / b.timbulan) * 100).toFixed(1), jumlah_penimbangan: b.rows.length,
      per_kecamatan: b.perKec.map(k => ({ kecamatan: k.kec, timbulan_ton: k.timbulan, reduksi_hulu_ton: k.hulu, masuk_tpa_ton: k.tpa })),
    })
  })

  /* -------------------------------- Kirim truk -------------------------------- */
  app.post('/dispatch', need('dispatch'), async c => {
    const { deviceId } = await body(c, z.object({ deviceId: id }))
    const now = Date.now()
    const [d] = await db.query<{ id: string; name: string; type: string }>('SELECT id, name, type FROM devices WHERE id = $1', [deviceId])
    if (!d) throw new HttpError(404, 'perangkat_tidak_ada', 'Perangkat tidak ditemukan.')
    if (d.type !== 'LDDS75') throw new HttpError(422, 'bukan_sensor_tps', 'Truk hanya dikirim ke TPS bersensor level.')
    await settleTasks(db, now)
    const task = await db.tx(async q => {
      const open = await q.query('SELECT id FROM tasks WHERE device_id = $1 AND NOT done', [d.id])
      if (open.length) throw new HttpError(409, 'tugas_sudah_ada', `Sudah ada truk menuju ${d.name}.`)
      const [t] = await q.query<{ id: number }>('INSERT INTO tasks (device_id, t0) VALUES ($1, $2) RETURNING id', [d.id, now])
      await pushEvent(q, 'info', `Tugas angkut dibuat untuk ${d.name}. Truk berangkat dari TPA.`, now)
      return t
    })
    return c.json({ id: task.id, deviceId: d.id, name: d.name, t0: now }, 201)
  })
  app.get('/tasks', need('monitor'), async c => {
    await settleTasks(db)
    const rows = await db.query('SELECT t.id, t.device_id AS "devId", d.name, t.t0, t.emptied, t.done FROM tasks t JOIN devices d ON d.id = t.device_id WHERE NOT t.done OR t.t0 > $1 ORDER BY t.id', [Date.now() - 30_000])
    return c.json({ tasks: rows })
  })

  /* ------------------------------- Warga dan insentif ------------------------------- */
  app.get('/warga/:id', need('wargaRead'), async c => {
    const [w] = await db.query<{ id: string; since: string }>('SELECT id, since FROM warga WHERE id = $1', [c.req.param('id')])
    if (!w) throw new HttpError(404, 'warga_tidak_ada', 'ID tidak ditemukan.')
    const setoran = await db.query('SELECT id, ts, kategori, kg, poin, lokasi FROM setoran WHERE warga_id = $1 ORDER BY ts DESC', [w.id])
    return c.json({ ...w, setoran, totalPoin: setoran.reduce((a: number, s: any) => a + s.poin, 0) })
  })
  app.post('/warga/:id/setoran', need('setoran'), async c => {
    const input = await body(c, setoranIn)
    const wid = c.req.param('id')
    const now = Date.now()
    const start = Date.parse(`${dayOf(now)}T00:00:00Z`) - 7 * 3600_000
    const out = await db.tx(async q => {
      const [w] = await q.query('SELECT id FROM warga WHERE id = $1 FOR UPDATE', [wid])
      if (!w) throw new HttpError(404, 'warga_tidak_ada', 'ID tidak ditemukan.')
      const [{ sudah }] = await q.query<{ sudah: number }>('SELECT coalesce(sum(poin), 0)::int AS sudah FROM setoran WHERE warga_id = $1 AND ts >= $2', [wid, start])
      const mentah = Math.floor(input.kg * POIN_RATE[input.kategori])
      const poin = Math.max(0, Math.min(mentah, BATAS_HARIAN - sudah))
      const sid = `${wid}-${now}-${randomUUID().slice(0, 6)}`
      await q.query('INSERT INTO setoran (id, warga_id, ts, kategori, kg, poin, lokasi) VALUES ($1,$2,$3,$4,$5,$6,$7)', [sid, wid, now, input.kategori, input.kg, poin, input.lokasi])
      await pushEvent(q, 'info', `Setoran ${input.kg} kg ${input.kategori} untuk ${wid}: +${poin} poin.`, now)
      return { id: sid, poin, capped: poin < mentah }
    })
    return c.json(out, 201)
  })

  return app
}

/** Satu instance aplikasi per proses. Migrasi dan seed dijalankan sekali. */
let cached: Promise<ReturnType<typeof createApp>> | undefined
export function getApp() {
  cached ??= (async () => {
    const { createDb } = await import('./db.js')
    const db = await createDb()
    await migrateAndSeed(db)
    return createApp(db)
  })().catch(e => { cached = undefined; throw e })
  return cached
}
