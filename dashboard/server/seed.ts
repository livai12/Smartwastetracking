import { DAYS, HARI, TPS_LIST, TRUKS, DEFAULT_THR, seedDevices, seedWarga } from '../src/lib/data.js'
import type { Db, Queryable } from './db.js'
import { SCHEMA } from './db.js'
import { dayOf, dayStart } from './time.js'

/** Sisipkan banyak baris sekaligus lewat satu pernyataan (jsonb_to_recordset), supaya seed cepat juga ke Postgres jarak jauh. */
async function bulk(q: Queryable, table: string, cols: string, rows: object[]) {
  if (!rows.length) return
  const names = cols.split(',').map(c => c.trim().split(' ')[0]).join(', ')
  await q.query(`INSERT INTO ${table} (${names}) SELECT ${names} FROM jsonb_to_recordset($1::jsonb) AS x(${cols})`, [JSON.stringify(rows)])
}

const addDays = (day: string, n: number) => dayOf(dayStart(day) + n * 86400000 + 12 * 3600_000)
const minutes = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }

/** Buat skema dan isi data simulasi bila database masih kosong. Aman dipanggil bersamaan dari beberapa instance. */
export async function migrateAndSeed(db: Db, now = Date.now()) {
  await db.exec(SCHEMA)
  await db.tx(async q => {
    await q.query('SELECT pg_advisory_xact_lock(2026)')
    const [{ n }] = await q.query<{ n: number }>('SELECT count(*)::int AS n FROM tps')
    if (n > 0) return

    await bulk(q, 'tps', 'id text, name text, kec text', TPS_LIST)
    await bulk(q, 'trucks', 'id text, plate text, tara double precision', TRUKS.map(t => ({ id: t.id, plate: t.plat, tara: t.tara })))

    const devs = seedDevices(now)
    await bulk(q, 'devices',
      'id text, dev_eui text, name text, kec text, type text, tps_id text, lng double precision, lat double precision, fill double precision, batt_v double precision, rssi integer, snr double precision, last_seen_at double precision, interval_min integer, gw text, weights jsonb',
      devs.map(d => ({ id: d.id, dev_eui: d.devEui, name: d.name, kec: d.kec, type: d.type, tps_id: d.tpsId ?? null, lng: d.lng, lat: d.lat, fill: d.fill, batt_v: d.battV, rssi: d.rssi, snr: d.snr, last_seen_at: d.lastSeenAt, interval_min: d.intervalMin, gw: d.gw, weights: d.weights ?? null })))
    await bulk(q, 'telemetry', 'device_id text, ts double precision, fill double precision, batt_v double precision, rssi integer, snr double precision, weights jsonb',
      devs.map(d => ({ device_id: d.id, ts: d.lastSeenAt, fill: d.type === 'LDDS75' ? d.fill : null, batt_v: d.battV, rssi: d.rssi, snr: d.snr, weights: d.weights ?? null })))

    const last = dayOf(now)
    const dayKey = (i: number) => addDays(last, -(HARI - 1 - i))
    await bulk(q, 'daily', 'day date, timbulan double precision, hulu double precision, kec_hulu jsonb',
      DAYS.map(d => ({ day: dayKey(d.idx), timbulan: d.timbulan, hulu: d.hulu, kec_hulu: d.kecHulu })))

    const rit: object[] = []
    const d4: object[] = []
    for (const d of DAYS) {
      const day = dayKey(d.idx)
      const t0 = dayStart(day)
      for (const r of d.rows) {
        const ts = t0 + minutes(r.time) * 60000
        const ritId = r.scanned ? `D3-${r.id}` : null
        if (ritId) rit.push({ id: ritId, day, ts: ts - 45 * 60000, truck_id: r.truckId, tps_id: r.tpsId, tujuan: 'TPA', foto: true, offline_created: false, note: null })
        d4.push({ id: r.id, day, ts, truck_id: r.truckId, bruto: r.bruto, tara: r.tara, neto: r.neto, tps_id: r.tpsId, rit_id: ritId, manual: false })
      }
      for (const o of d.d3only) rit.push({ id: o.id, day, ts: t0 + minutes(o.time) * 60000, truck_id: o.truckId, tps_id: o.tpsId, tujuan: o.tujuan, foto: false, offline_created: false, note: o.note })
    }
    await bulk(q, 'rit', 'id text, day date, ts double precision, truck_id text, tps_id text, tujuan text, foto boolean, offline_created boolean, note text', rit)
    await bulk(q, 'tpa_weighings', 'id text, day date, ts double precision, truck_id text, bruto double precision, tara double precision, neto double precision, tps_id text, rit_id text, manual boolean', d4)

    const warga = seedWarga(now)
    await bulk(q, 'warga', 'id text, since text', warga.map(w => ({ id: w.id, since: w.since })))
    await bulk(q, 'setoran', 'id text, warga_id text, ts double precision, kategori text, kg double precision, poin integer, lokasi text',
      warga.flatMap(w => w.setoran.map(s => ({ id: s.id, warga_id: w.id, ts: s.ts, kategori: s.kategori, kg: s.kg, poin: s.poin, lokasi: s.lokasi }))))

    await q.query('INSERT INTO settings (key, value) VALUES ($1, $2::jsonb)', ['thresholds', JSON.stringify(DEFAULT_THR)])
    await q.query('INSERT INTO events (ts, level, text) VALUES ($1, $2, $3)', [now, 'info', 'Basis data diisi dengan data simulasi 30 hari. Belum ada data lapangan.'])
  })
}
