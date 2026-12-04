import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PERMS, ROLE_IDS, type Role } from '../auth.js'
import { createApp } from '../app.js'
import { createDb, type Db } from '../db.js'
import { migrateAndSeed } from '../seed.js'

let db: Db
let app: ReturnType<typeof createApp>
const tokens = {} as Record<Role, string>

const call = async (method: string, path: string, opts: { role?: Role; body?: unknown; headers?: Record<string, string> } = {}) => {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) }
  if (opts.role) headers.authorization = `Bearer ${tokens[opts.role]}`
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  const res = await app.request(`/api${path}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) })
  return { status: res.status, json: (await res.json()) as any }
}
const ingest = (devEui: string, object: object, extra: object = {}) =>
  call('POST', '/ingest/chirpstack?event=up', { headers: { 'x-ingest-key': 'dev-ingest-key' }, body: { deviceInfo: { devEui }, object, rxInfo: [{ rssi: -90, snr: 5 }], ...extra } })

beforeAll(async () => {
  process.env.DISPATCH_EMPTY_S = '0.05'
  process.env.DISPATCH_DONE_S = '0.1'
  db = await createDb(process.env.TEST_DATABASE_URL ?? '')
  await migrateAndSeed(db)
  app = createApp(db)
  for (const r of ROLE_IDS) tokens[r] = (await call('POST', '/auth/token', { body: { role: r } })).json.token
}, 60_000)
afterAll(() => db.close())

describe('akses', () => {
  it('health terbuka dan melaporkan penyimpanan', async () => {
    const r = await call('GET', '/health')
    expect(r.status).toBe(200)
    expect(r.json).toMatchObject({ ok: true, storage: process.env.TEST_DATABASE_URL ? 'postgres' : 'memory' })
  })
  it('menolak tanpa token dan token palsu', async () => {
    expect((await call('GET', '/devices')).status).toBe(401)
    expect((await call('GET', '/devices', { headers: { authorization: 'Bearer abc.def' } })).status).toBe(401)
    const t = tokens.admin.replace(/.$/, c => (c === 'a' ? 'b' : 'a'))
    expect((await call('GET', '/devices', { headers: { authorization: `Bearer ${t}` } })).status).toBe(401)
  })
  it('izin peran sejalan dengan ROLES di frontend', () => {
    const src = readFileSync(new URL('../../src/lib/store.tsx', import.meta.url), 'utf8')
    const flag = (role: string, k: string) => new RegExp(`${role}: \\{[^\\n]*edit: \\{[^}]*${k}: (true|false)`).exec(src)?.[1] === 'true'
    for (const role of ROLE_IDS) {
      expect(flag(role, 'timbang'), `${role}.timbang`).toBe((PERMS.timbang as readonly string[]).includes(role))
      expect(flag(role, 'hulu'), `${role}.hulu`).toBe((PERMS.hulu as readonly string[]).includes(role))
      expect(flag(role, 'rit'), `${role}.rit`).toBe((PERMS.rit as readonly string[]).includes(role))
      expect(flag(role, 'ambang'), `${role}.ambang`).toBe((PERMS.ambang as readonly string[]).includes(role))
      expect(flag(role, 'setoran'), `${role}.setoran`).toBe((PERMS.setoran as readonly string[]).includes(role))
    }
  })
  it('warga tidak boleh membaca neraca atau perangkat', async () => {
    expect((await call('GET', '/balance', { role: 'warga' })).status).toBe(403)
    expect((await call('GET', '/devices', { role: 'kader' })).status).toBe(403)
  })
})

describe('data awal dan neraca', () => {
  it('master sesuai proposal: 74 TPS, 43 truk', async () => {
    const m = (await call('GET', '/master', { role: 'pimpinan' })).json
    expect(m.tps).toHaveLength(74)
    expect(m.trucks).toHaveLength(43)
    expect(m.konstanta.kapasitasTpa).toBe(450)
  })
  it('neraca hari terakhir: 731,29 timbulan, 200 hulu, 488,5 masuk TPA', async () => {
    const b = (await call('GET', '/balance', { role: 'pimpinan' })).json
    expect(b.timbulan).toBeCloseTo(731.29, 2)
    expect(b.hulu).toBeCloseTo(200, 2)
    expect(b.tpa).toBeCloseTo(488.5, 1)
    expect(b.selisih).toBeCloseTo(b.timbulan - b.hulu - b.tpa, 2)
    expect(b.bebanTpa.level).toBe('lampaui')
    expect(b.tanpaRitasi).toBeGreaterThan(0)
    expect(b.perKec).toHaveLength(5)
  })
  it('tren 30 hari', async () => {
    const t = (await call('GET', '/reports/trend', { role: 'admin' })).json
    expect(t.trend).toHaveLength(30)
  })
  it('tanggal salah ditolak', async () => {
    expect((await call('GET', '/balance?date=31-12-2026', { role: 'admin' })).status).toBe(422)
  })
  it('ekspor Satu Data tidak memuat plat atau ID truk', async () => {
    const r = await call('GET', '/export/satudata', { role: 'admin' })
    expect(r.status).toBe(200)
    expect(r.json.dataset).toBe('neraca-sampah-harian-kota-malang')
    expect(JSON.stringify(r.json)).not.toMatch(/plate|truckId|DLH-|WRG-|N \d{4} /)
  })
})

describe('ingest ChirpStack', () => {
  let eui = ''
  let tpsDev: any
  beforeAll(async () => {
    const devs = (await call('GET', '/devices', { role: 'admin' })).json.devices as any[]
    tpsDev = devs.find(d => d.name === 'TPS Dinoyo')
    eui = tpsDev.devEui
  })
  it('menolak tanpa kunci', async () => {
    const r = await call('POST', '/ingest/chirpstack', { body: { deviceInfo: { devEui: eui }, object: { distance: 500 } } })
    expect(r.status).toBe(401)
  })
  it('menolak DevEUI yang tidak ada di master', async () => {
    expect((await ingest('0000000000000000', { distance: 500 })).status).toBe(404)
  })
  it('menolak jarak di luar rentang sensor', async () => {
    expect((await ingest(eui, { distance: 9000 })).status).toBe(422)
    expect((await ingest(eui, { distance: 'abc' })).status).toBe(422)
    expect((await ingest(eui, {})).status).toBe(422)
  })
  it('menolak uplink bertanda waktu di masa depan', async () => {
    expect((await ingest(eui, { distance: 500 }, { time: new Date(Date.now() + 3600_000).toISOString() })).status).toBe(422)
  })
  it('mengabaikan event selain up', async () => {
    const r = await call('POST', '/ingest/chirpstack?event=join', { headers: { 'x-ingest-key': 'dev-ingest-key' }, body: {} })
    expect(r.status).toBe(202)
  })
  it('uplink valid memperbarui status, dan fCnt ganda tidak dihitung dua kali', async () => {
    const a = await ingest(eui, { Distance: '400', Bat: 3.55 }, { fCnt: 9001 })
    expect(a.status).toBe(201)
    expect(a.json.stateUpdated).toBe(true)
    expect(a.json.fill).toBeCloseTo(((1400 - 400) / (1400 - 300)) * 100, 0)
    const dup = await ingest(eui, { Distance: '400', Bat: 3.55 }, { fCnt: 9001 })
    expect(dup.status).toBe(200)
    expect(dup.json.duplicate).toBe(true)
  })
  it('melintasi ambang isi membuat kejadian peringatan satu kali', async () => {
    await ingest(eui, { distance: 1200 }, { fCnt: 9002 }) // ~18%
    const before = (await call('GET', '/events?limit=200', { role: 'admin' })).json.events.length
    await ingest(eui, { distance: 350 }, { fCnt: 9003 }) // ~95%
    await ingest(eui, { distance: 340 }, { fCnt: 9004 }) // tetap di atas ambang
    const ev = (await call('GET', '/events?limit=200', { role: 'admin' })).json.events as any[]
    expect(ev.length - before).toBe(1)
    expect(ev[0]).toMatchObject({ level: 'alert' })
    const alerts = (await call('GET', '/alerts', { role: 'petugas' })).json.alerts as any[]
    expect(alerts.some(a => a.kind === 'penuh' && a.devId === tpsDev.id)).toBe(true)
  })
  it('uplink terlambat disimpan tetapi tidak menimpa status terbaru', async () => {
    const old = new Date(Date.now() - 3600_000).toISOString()
    const r = await ingest(eui, { distance: 1300 }, { fCnt: 9005, time: old })
    expect(r.json.stateUpdated).toBe(false)
    const d = ((await call('GET', '/devices', { role: 'admin' })).json.devices as any[]).find(x => x.id === tpsDev.id)
    expect(d.fill).toBeGreaterThan(90)
  })
  it('node timbang menerima bobot dan menolak nilai negatif', async () => {
    const lcc = ((await call('GET', '/devices', { role: 'admin' })).json.devices as any[]).find(d => d.type === 'LCC01-LB')
    expect((await ingest(lcc.devEui, { weights: { organik: 10, anorganik: 5, residu: -1 } })).status).toBe(422)
    const ok = await ingest(lcc.devEui, { weights: { organik: 2000, anorganik: 700, residu: 900 }, bat: 3.5 }, { fCnt: 77 })
    expect(ok.status).toBe(201)
  })
})

describe('ritasi dan timbangan TPA', () => {
  it('rit idempoten dan menolak truk atau TPS tak dikenal', async () => {
    const body = { id: 'D3-uji-1', truckId: 'DLH-01', tpsId: 'TPS-02', tujuan: 'TPS3R' }
    const a = await call('POST', '/rit', { role: 'petugas', body })
    expect(a.status).toBe(201)
    const b = await call('POST', '/rit', { role: 'petugas', body })
    expect(b.status).toBe(200)
    expect(b.json.duplicate).toBe(true)
    expect((await call('POST', '/rit', { role: 'petugas', body: { ...body, id: 'x', truckId: 'NOPE' } })).status).toBe(422)
    expect((await call('POST', '/rit', { role: 'petugas', body: { ...body, id: 'y', tpsId: 'NOPE' } })).status).toBe(422)
    expect((await call('POST', '/rit', { role: 'operator', body: { ...body, id: 'z' } })).status).toBe(403)
  })
  it('timbangan tanpa rit menambah selisih, lalu rit TPA dari truk yang sama menautkannya', async () => {
    const before = (await call('GET', '/balance', { role: 'admin' })).json
    const w = await call('POST', '/tpa/weighings', { role: 'operator', body: { truckId: 'DLH-05', bruto: 14.2, tara: 8.1 } })
    expect(w.status).toBe(201)
    expect(w.json.neto).toBeCloseTo(6.1, 2)
    const mid = (await call('GET', '/balance', { role: 'admin' })).json
    expect(mid.tpa).toBeCloseTo(before.tpa + 6.1, 1)
    if (w.json.status === 'tanpa-ritasi') {
      expect(mid.tanpaRitasi).toBeCloseTo(before.tanpaRitasi + 6.1, 1)
      const r = await call('POST', '/rit', { role: 'petugas', body: { truckId: 'DLH-05', tpsId: 'TPS-03', tujuan: 'TPA' } })
      expect(r.json.matchedWeighingId).toBe(w.json.id)
      const after = (await call('GET', '/balance', { role: 'admin' })).json
      expect(after.tanpaRitasi).toBeCloseTo(before.tanpaRitasi, 1)
    }
  })
  it('validasi timbangan: bruto ≤ tara, > 40 t, truk tak dikenal', async () => {
    const post = (body: object) => call('POST', '/tpa/weighings', { role: 'admin', body })
    expect((await post({ truckId: 'DLH-01', bruto: 5, tara: 8 })).status).toBe(422)
    expect((await post({ truckId: 'DLH-01', bruto: 41, tara: 8 })).status).toBe(422)
    expect((await post({ truckId: 'NOPE', bruto: 12, tara: 8 })).status).toBe(422)
    expect((await post({ truckId: 'DLH-01', bruto: 'x' })).status).toBe(422)
  })
  it('rit TPA online mengosongkan perkiraan isi TPS bersensor', async () => {
    const devs = (await call('GET', '/devices', { role: 'admin' })).json.devices as any[]
    const d = devs.find(x => x.name === 'TPS Gadang')
    expect(d.fill).toBeGreaterThan(80)
    await call('POST', '/rit', { role: 'petugas', body: { truckId: 'DLH-02', tpsId: d.tpsId, tujuan: 'TPA' } })
    const after = ((await call('GET', '/devices', { role: 'admin' })).json.devices as any[]).find(x => x.id === d.id)
    expect(after.fill).toBe(6)
  })
  it('sinkron antrean offline: batch, idempoten', async () => {
    const items = [1, 2].map(i => ({ id: `D3-off-${i}`, truckId: 'DLH-03', tpsId: 'TPS-04', tujuan: 'PDU', ts: Date.now() - i * 60_000 }))
    const a = await call('POST', '/rit/sync', { role: 'petugas', body: { items } })
    expect(a.json.results.every((r: any) => r.duplicate === false)).toBe(true)
    const b = await call('POST', '/rit/sync', { role: 'petugas', body: { items } })
    expect(b.json.results.every((r: any) => r.duplicate === true)).toBe(true)
  })
})

describe('ambang, hulu, kirim truk, warga', () => {
  it('hanya admin mengubah ambang, dan nilai di luar rentang ditolak', async () => {
    expect((await call('PUT', '/settings', { role: 'pengelola', body: { fill: 70 } })).status).toBe(403)
    expect((await call('PUT', '/settings', { role: 'admin', body: { fill: 20 } })).status).toBe(422)
    expect((await call('PUT', '/settings', { role: 'admin', body: {} })).status).toBe(422)
    const ok = await call('PUT', '/settings', { role: 'admin', body: { fill: 70 } })
    expect(ok.json.settings).toMatchObject({ fill: 70, batt: 3.3, silentH: 24 })
    await call('PUT', '/settings', { role: 'admin', body: { fill: 80 } })
  })
  it('penimbangan hulu menambah reduksi di neraca', async () => {
    const devs = (await call('GET', '/devices', { role: 'admin' })).json.devices as any[]
    const lcc = devs.find(d => d.type === 'LCC01-LB')
    const before = (await call('GET', '/balance', { role: 'admin' })).json.hulu
    expect((await call('POST', '/hulu/weighings', { role: 'pengelola', body: { deviceId: lcc.id, kategori: 'organik', kg: 500 } })).status).toBe(201)
    expect((await call('GET', '/balance', { role: 'admin' })).json.hulu).toBeCloseTo(before + 0.5, 2)
    expect((await call('POST', '/hulu/weighings', { role: 'pengelola', body: { deviceId: devs.find(d => d.type === 'LDDS75').id, kategori: 'organik', kg: 5 } })).status).toBe(422)
    expect((await call('POST', '/hulu/weighings', { role: 'operator', body: { deviceId: lcc.id, kategori: 'organik', kg: 5 } })).status).toBe(403)
  })
  it('kirim truk: tugas, kosongkan TPS, selesai, dan tolak ganda', async () => {
    const devs = (await call('GET', '/devices', { role: 'admin' })).json.devices as any[]
    const d = devs.find(x => x.name === 'TPS Sumbersari')
    expect(d.fill).toBeGreaterThan(80)
    expect((await call('POST', '/dispatch', { role: 'pengelola', body: { deviceId: d.id } })).status).toBe(403)
    const a = await call('POST', '/dispatch', { role: 'admin', body: { deviceId: d.id } })
    expect(a.status).toBe(201)
    expect((await call('POST', '/dispatch', { role: 'admin', body: { deviceId: d.id } })).status).toBe(409)
    await new Promise(r => setTimeout(r, 250))
    const after = ((await call('GET', '/devices', { role: 'admin' })).json.devices as any[]).find(x => x.id === d.id)
    expect(after.fill).toBe(6)
    const tasks = (await call('GET', '/tasks', { role: 'admin' })).json.tasks as any[]
    expect(tasks.find(t => t.devId === d.id)).toMatchObject({ emptied: true, done: true })
    expect((await call('POST', '/dispatch', { role: 'admin', body: { deviceId: 'LCC01-01' } })).status).toBe(422)
  })
  it('setoran warga: poin sesuai tarif dan dibatasi 100 per hari', async () => {
    const id = 'WRG-H8N3-15'
    const a = await call('POST', `/warga/${id}/setoran`, { role: 'kader', body: { kategori: 'anorganik', kg: 4, lokasi: 'Bank Sampah Klojen' } })
    expect(a.json).toMatchObject({ poin: 40, capped: false })
    const b = await call('POST', `/warga/${id}/setoran`, { role: 'kader', body: { kategori: 'anorganik', kg: 20, lokasi: 'Bank Sampah Klojen' } })
    expect(b.json).toMatchObject({ poin: 60, capped: true })
    const c = await call('POST', `/warga/${id}/setoran`, { role: 'kader', body: { kategori: 'anorganik', kg: 5, lokasi: 'Bank Sampah Klojen' } })
    expect(c.json.poin).toBe(0)
    const w = await call('GET', `/warga/${id}`, { role: 'warga' })
    expect(w.json.totalPoin).toBeGreaterThanOrEqual(100)
    expect((await call('POST', `/warga/${id}/setoran`, { role: 'warga', body: { kategori: 'organik', kg: 1, lokasi: 'x' } })).status).toBe(403)
    expect((await call('GET', '/warga/TIDAK-ADA', { role: 'warga' })).status).toBe(404)
    expect((await call('POST', `/warga/${id}/setoran`, { role: 'kader', body: { kategori: 'organik', kg: -1, lokasi: 'x' } })).status).toBe(422)
  })
})
