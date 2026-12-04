import { mulberry32 } from './format.js'
import { POS, type LngLat } from './geo.js'

/* ------------------------------------------------------------------ */
/* Konstanta yang bersumber dari proposal (Bab 1-5) dan workbook Modul */
/* ------------------------------------------------------------------ */
export const KAPASITAS_TPA = 450 // ton/hari, Kementerian PUPR 2021
export const AMBANG_90 = 405 // 90% kapasitas
export const AMBANG_110 = 495 // 110% kapasitas
export const TIMBULAN = 731.29 // ton/hari, DLH 2024
export const REDUKSI_HULU = 200 // ton/hari, Wali Kota Sep 2025 (~200)
export const TOTAL_TPS = 74
export const TOTAL_TRUK = 43
export const BANK_SAMPAH = 370
export const TARGET_RESIDU = 30 // %
export const BASELINE_RESIDU = 64 // % laporan DLH
export const PENDUDUK = 891859

export type Kec = 'Kedungkandang' | 'Sukun' | 'Klojen' | 'Blimbing' | 'Lowokwaru'
export const KECS: Kec[] = ['Kedungkandang', 'Sukun', 'Klojen', 'Blimbing', 'Lowokwaru']

/** Kepadatan: BPS KDA 2026 (hal. 55). Lowokwaru belum tercatat di workbook. Share = alokasi simulasi. */
export const KEC_INFO: Record<Kec, { density: number | null; share: number }> = {
  Lowokwaru: { density: null, share: 0.24 },
  Blimbing: { density: 10848, share: 0.21 },
  Klojen: { density: 11406, share: 0.12 },
  Kedungkandang: { density: 5499, share: 0.22 },
  Sukun: { density: 9943, share: 0.21 },
}

/* ------------------------------ Master TPS ------------------------------ */
const NAMA: Record<Kec, string[]> = {
  Kedungkandang: ['Buring', 'Bumiayu', 'Sawojajar', 'Lesanpuro', 'Cemorokandang', 'Madyopuro', 'Wonokoyo', 'Tlogowaru', 'Kotalama', 'Mergosono', 'Arjowinangun', 'Kedungkandang'],
  Sukun: ['Gadang', 'Bandulan', 'Ciptomulyo', 'Karangbesuki', 'Pisang Candi', 'Tanjungrejo', 'Bandungrejosari', 'Kebonsari', 'Mulyorejo', 'Sukun'],
  Klojen: ['Pasar Besar', 'Oro-oro Dowo', 'Kasin', 'Kauman', 'Sukoharjo', 'Penanggungan', 'Gadingasri', 'Bareng', 'Kiduldalem', 'Samaan', 'Rampal Celaket'],
  Blimbing: ['Arjosari', 'Bunulrejo', 'Polowijen', 'Balearjosari', 'Purwodadi', 'Pandanwangi', 'Purwantoro', 'Jodipan', 'Polehan', 'Kesatrian', 'Blimbing'],
  Lowokwaru: ['Dinoyo', 'Sumbersari', 'Ketawanggede', 'Tlogomas', 'Merjosari', 'Tulusrejo', 'Tasikmadu', 'Jatimulyo', 'Tunjungsekar', 'Mojolangu', 'Tunggulwulung', 'Lowokwaru'],
}
export interface Tps { id: string; name: string; kec: Kec }
export const TPS_LIST: Tps[] = (() => {
  const out: Tps[] = []
  let n = 1
  const target: Record<Kec, number> = { Kedungkandang: 16, Sukun: 14, Klojen: 9, Blimbing: 15, Lowokwaru: 20 }
  for (const k of KECS) {
    for (let i = 0; i < target[k]; i++) {
      const base = NAMA[k][i % NAMA[k].length]
      const name = i < NAMA[k].length ? `TPS ${base}` : `TPS ${base} II`
      out.push({ id: `TPS-${String(n++).padStart(2, '0')}`, name, kec: k })
    }
  }
  return out
})()
export const tpsById = (id: string) => TPS_LIST.find(t => t.id === id)!

/* --------------------------------- Truk --------------------------------- */
export interface Truk { id: string; plat: string; tara: number }
export const TRUKS: Truk[] = (() => {
  const r = mulberry32(4309)
  const huruf = 'ABCDEFGHJKLMNPRSTUVWXYZ'
  return Array.from({ length: TOTAL_TRUK }, (_, i) => ({
    id: `DLH-${String(i + 1).padStart(2, '0')}`,
    plat: `N ${1000 + Math.floor(r() * 8999)} ${huruf[Math.floor(r() * huruf.length)]}${huruf[Math.floor(r() * huruf.length)]}`,
    tara: Math.round((5.6 + r() * 3.4) * 100) / 100,
  }))
})()
export const trukById = (id: string) => TRUKS.find(t => t.id === id)!

/* ------------------------------ Data harian ------------------------------ */
export interface D4Row {
  id: string
  time: string
  truckId: string
  plate: string
  tpsId: string // asal sebenarnya; hanya diketahui sistem bila ada ritasi D3
  bruto: number
  tara: number
  neto: number
  scanned: boolean
  manual?: boolean
}
export interface D3Only { id: string; time: string; truckId: string; tpsId: string; tujuan: 'TPS3R' | 'PDU' | 'TPA'; note: string }
export interface DayData {
  idx: number
  date: Date
  timbulan: number
  hulu: number
  tpa: number
  rows: D4Row[]
  d3only: D3Only[]
  kecHulu: Record<Kec, number>
}

export const HARI = 30
export const TODAY = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d })()

const r2 = (n: number) => Math.round(n * 100) / 100

function makeDay(idx: number): DayData {
  const date = new Date(TODAY)
  date.setDate(TODAY.getDate() - (HARI - 1 - idx))
  const r = mulberry32(9100 + idx * 31)
  const last = idx === HARI - 1
  const dow = date.getDay() // 0 minggu
  const dowAdj = [-22, 12, 6, 2, 0, 8, -6][dow]
  const trend = Math.sin(idx / 4.2) * 13
  const tpa = last ? 488.5 : r2(Math.min(528, Math.max(436, 476 + dowAdj + trend + (r() - 0.5) * 24)))
  const timbulan = last ? TIMBULAN : r2(TIMBULAN * (0.965 + r() * 0.07))
  const hulu = last ? REDUKSI_HULU : r2(REDUKSI_HULU * (0.92 + r() * 0.16))

  const n = Math.round(tpa / 6.0)
  const w = Array.from({ length: n }, () => 0.6 + r() * 0.8)
  const sw = w.reduce((a, b) => a + b, 0)
  const nets = w.map(x => r2((x / sw) * tpa))
  nets[n - 1] = r2(nets[n - 1] + (tpa - nets.reduce((a, b) => a + b, 0)))

  const kecPick = () => {
    let x = r()
    for (const k of KECS) { x -= KEC_INFO[k].share; if (x <= 0) return k }
    return 'Lowokwaru' as Kec
  }
  const mins = Array.from({ length: n }, () => 7 * 60 + Math.floor(r() * 9.5 * 60)).sort((a, b) => a - b)
  const rows: D4Row[] = nets.map((neto, i) => {
    const truk = TRUKS[Math.floor(r() * TRUKS.length)]
    const k = kecPick()
    const pool = TPS_LIST.filter(t => t.kec === k)
    const tps = pool[Math.floor(r() * pool.length)]
    const m = mins[i]
    return {
      id: `D4-${idx}-${i}`,
      time: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`,
      truckId: truk.id,
      plate: truk.plat,
      tpsId: tps.id,
      bruto: r2(truk.tara + neto),
      tara: truk.tara,
      neto,
      scanned: r() > 0.085,
    }
  })
  if (last) {
    // pastikan ada cukup baris tanpa ritasi untuk demo simulator petugas
    let miss = rows.filter(x => !x.scanned).length
    for (let i = rows.length - 1; i >= 0 && miss < 6; i -= 7) { if (rows[i].scanned) { rows[i].scanned = false; miss++ } }
  }

  const d3src: { tujuan: D3Only['tujuan']; note: string }[] = [
    { tujuan: 'TPS3R', note: 'Angkut ke TPS3R (tidak melewati jembatan timbang TPA)' },
    { tujuan: 'PDU', note: 'Angkut ke PDU (tidak melewati jembatan timbang TPA)' },
    { tujuan: 'TPS3R', note: 'Angkut ke TPS3R (tidak melewati jembatan timbang TPA)' },
    ...(last ? [{ tujuan: 'TPA' as D3Only['tujuan'], note: 'Tujuan TPA, belum ada catatan timbang. Perlu verifikasi operator.' }] : []),
  ]
  const d3only: D3Only[] = d3src.map((x, i) => {
    const truk = TRUKS[Math.floor(r() * TRUKS.length)]
    const tps = TPS_LIST[Math.floor(r() * TPS_LIST.length)]
    return { id: `D3-${idx}-${i}`, time: `${String(8 + i * 2).padStart(2, '0')}:${String(10 + Math.floor(r() * 45))}`, truckId: truk.id, tpsId: tps.id, tujuan: x.tujuan, note: x.note }
  })

  const kecHulu = {} as Record<Kec, number>
  let acc = 0
  KECS.forEach((k, i) => {
    kecHulu[k] = i === KECS.length - 1 ? r2(hulu - acc) : r2(hulu * KEC_INFO[k].share * (0.85 + r() * 0.3))
    acc += kecHulu[k]
  })
  // normalisasi agar jumlah kecamatan = total hulu
  const s = KECS.reduce((a, k) => a + kecHulu[k], 0)
  KECS.forEach(k => (kecHulu[k] = r2((kecHulu[k] / s) * hulu)))

  return { idx, date, timbulan, hulu, tpa, rows, d3only, kecHulu }
}
export const DAYS: DayData[] = Array.from({ length: HARI }, (_, i) => makeDay(i))

/* ------------------------------ Status TPA ------------------------------ */
export type Level = 'normal' | 'siaga' | 'lampaui' | 'kritis'
export function tpaLevel(ton: number): { level: Level; label: string; pct: number } {
  const pct = (ton / KAPASITAS_TPA) * 100
  if (ton >= AMBANG_110) return { level: 'kritis', label: 'Kritis ≥110%', pct }
  if (ton > KAPASITAS_TPA) return { level: 'lampaui', label: 'Peringatan >100%', pct }
  if (ton >= AMBANG_90) return { level: 'siaga', label: 'Siaga ≥90%', pct }
  return { level: 'normal', label: 'Normal', pct }
}

/* ------------------------- Rekonsiliasi D3 vs D4 ------------------------- */
export interface D3Add { id: string; truckId: string; tpsId: string; tujuan: 'TPA' | 'TPS3R' | 'PDU'; ts: number; foto: boolean; synced: boolean; offlineCreated: boolean }
export type RecStatus = 'cocok' | 'tanpa-ritasi'
export interface RecRow extends D4Row { status: RecStatus; tpsAsal: Tps | null; selisih: number }

export function reconcile(day: DayData, manual: D4Row[], added: D3Add[]): RecRow[] {
  const isToday = day.idx === HARI - 1
  const all = [...day.rows, ...(isToday ? manual : [])]
  const matchedByAdd = new Map<string, D3Add>()
  if (isToday) {
    const used = new Set<string>()
    for (const a of added.filter(x => x.synced && x.tujuan === 'TPA')) {
      const target = all.find(row => !row.scanned && !used.has(row.id) && row.truckId === a.truckId)
      if (target) { used.add(target.id); matchedByAdd.set(target.id, a) }
    }
  }
  return all.map(row => {
    const add = matchedByAdd.get(row.id)
    const ok = row.scanned || !!add
    return {
      ...row,
      status: ok ? 'cocok' : 'tanpa-ritasi',
      tpsAsal: ok ? tpsById(add ? add.tpsId : row.tpsId) : null,
      selisih: ok ? 0 : row.neto,
    }
  })
}

/* --------------------------- Perangkat telemetri --------------------------- */
export interface Device {
  id: string
  devEui: string
  name: string
  kec: Kec
  type: 'LDDS75' | 'LCC01-LB'
  tpsId?: string
  lng: number
  lat: number
  fill: number // %
  battV: number
  rssi: number
  snr: number
  lastSeenAt: number
  intervalMin: number
  gw: 'GW-01' | 'GW-02'
  weights?: { organik: number; anorganik: number; residu: number } // kg hari ini
}
export const GATEWAYS = [
  { id: 'GW-01', model: 'LPS8N (indoor)', name: 'Gedung tinggi pusat kota', lng: POS['Alun-alun'][0], lat: POS['Alun-alun'][1], kec: 'Klojen' as Kec },
  { id: 'GW-02', model: 'DLOS8N (outdoor)', name: 'Menara area Sukun', lng: POS['Sukun'][0], lat: POS['Sukun'][1], kec: 'Sukun' as Kec },
]
export const TPA_POS = { lng: POS['TPA'][0], lat: POS['TPA'][1] }
export const kmBetween = (aLng: number, aLat: number, bLng: number, bLat: number) => {
  const r = Math.PI / 180, dx = (bLng - aLng) * r * Math.cos(((aLat + bLat) / 2) * r), dy = (bLat - aLat) * r
  return Math.hypot(dx, dy) * 6371
}

export const DIST_KOSONG = 140 // cm, hasil kalibrasi kosong
export const DIST_PENUH = 30 // cm, hasil kalibrasi penuh (di atas zona buta 28 cm)
export const distFromFill = (fill: number) => DIST_KOSONG - (fill / 100) * (DIST_KOSONG - DIST_PENUH)
export const sensorErr = (dCm: number) => 1 + 0.003 * dCm

const PILOT: { n: string; kec: Kec; ll: LngLat; fill: number; batt: number; ageMin: number }[] = [
  { n: 'Pasar Besar', kec: 'Klojen', ll: POS['Pasar Besar'], fill: 62, batt: 3.58, ageMin: 7 },
  { n: 'Oro-oro Dowo', kec: 'Klojen', ll: POS['Oro-oro Dowo'], fill: 41, batt: 3.61, ageMin: 15 },
  { n: 'Dinoyo', kec: 'Lowokwaru', ll: POS['Dinoyo'], fill: 58, batt: 3.55, ageMin: 3 },
  { n: 'Sumbersari', kec: 'Lowokwaru', ll: POS['Sumbersari'], fill: 83, batt: 3.49, ageMin: 11 },
  { n: 'Arjosari', kec: 'Blimbing', ll: POS['Arjosari'], fill: 35, batt: 3.6, ageMin: 9 },
  { n: 'Bunulrejo', kec: 'Blimbing', ll: POS['Bunulrejo'], fill: 29, batt: 3.22, ageMin: 5 },
  { n: 'Gadang', kec: 'Sukun', ll: POS['Gadang'], fill: 86, batt: 3.52, ageMin: 14 },
  { n: 'Bandulan', kec: 'Sukun', ll: POS['Bandulan'], fill: 47, batt: 3.57, ageMin: 2 },
  { n: 'Sawojajar', kec: 'Kedungkandang', ll: POS['Sawojajar'], fill: 68, batt: 3.59, ageMin: 18 },
  { n: 'Buring', kec: 'Kedungkandang', ll: POS['Buring'], fill: 52, batt: 3.5, ageMin: 27 * 60 },
]
const FASILITAS: { n: string; kec: Kec; ll: LngLat; w: [number, number, number] }[] = [
  { n: 'TPS3R Sampel Lowokwaru', kec: 'Lowokwaru', ll: POS['Merjosari'], w: [1420, 610, 780] },
  { n: 'TPS3R Sampel Kedungkandang', kec: 'Kedungkandang', ll: POS['Madyopuro'], w: [1180, 740, 520] },
  { n: 'PDU Sampel Sukun', kec: 'Sukun', ll: POS['Tanjungrejo'], w: [2210, 380, 940] },
]
export function seedDevices(now: number): Device[] {
  const r = mulberry32(777)
  const hex = () => Array.from({ length: 10 }, () => Math.floor(r() * 16).toString(16)).join('').toUpperCase()
  const link = ([lng, lat]: LngLat) => {
    const d1 = kmBetween(lng, lat, GATEWAYS[0].lng, GATEWAYS[0].lat)
    const d2 = kmBetween(lng, lat, GATEWAYS[1].lng, GATEWAYS[1].lat)
    const gw = d1 <= d2 ? GATEWAYS[0].id : GATEWAYS[1].id
    const d = Math.min(d1, d2)
    const rssi = Math.round(-68 - d * 5.5 - r() * 5)
    const snr = Math.round((9 - d * 1.1 + (r() - 0.5) * 3) * 10) / 10
    return { gw: gw as 'GW-01' | 'GW-02', rssi, snr }
  }
  const pilotTps = TPS_LIST.filter(t => PILOT.some(p => t.name === `TPS ${p.n}` && p.kec === t.kec))
  const devs: Device[] = PILOT.map((p, i) => {
    const l = link(p.ll)
    const tps = pilotTps.find(t => t.name === `TPS ${p.n}`)
    return {
      id: `LDDS75-${String(i + 1).padStart(2, '0')}`, devEui: `A84041${hex()}`.slice(0, 16),
      name: `TPS ${p.n}`, kec: p.kec, type: 'LDDS75' as const, tpsId: tps?.id,
      lng: p.ll[0], lat: p.ll[1], fill: p.fill, battV: p.batt, rssi: p.ageMin > 1440 ? -119 : l.rssi, snr: p.ageMin > 1440 ? -14.5 : l.snr,
      lastSeenAt: now - p.ageMin * 60000, intervalMin: 20, gw: l.gw,
    }
  })
  FASILITAS.forEach((f, i) => {
    const l = link(f.ll)
    devs.push({
      id: `LCC01-${String(i + 1).padStart(2, '0')}`, devEui: `A84041${hex()}`.slice(0, 16),
      name: f.n, kec: f.kec, type: 'LCC01-LB', lng: f.ll[0], lat: f.ll[1], fill: 0, battV: 3.6 - r() * 0.08,
      rssi: l.rssi, snr: l.snr, lastSeenAt: now - (4 + i * 6) * 60000, intervalMin: 15, gw: l.gw,
      weights: { organik: f.w[0], anorganik: f.w[1], residu: f.w[2] },
    })
  })
  return devs
}

export interface Thresholds { fill: number; batt: number; silentH: number }
export const DEFAULT_THR: Thresholds = { fill: 80, batt: 3.3, silentH: 24 }
export const BATT_MIN = DEFAULT_THR.batt // V, ambang awal (dikalibrasi saat pilot)
export const FILL_ALERT = DEFAULT_THR.fill
export const STALE_MIN = DEFAULT_THR.silentH * 60

export type DevAlert = { kind: 'penuh' | 'baterai' | 'senyap' | 'sinyal'; text: string }
export function deviceAlerts(d: Device, nowMs: number, thr: Thresholds = DEFAULT_THR): DevAlert[] {
  const out: DevAlert[] = []
  const age = (nowMs - d.lastSeenAt) / 60000
  const stale = thr.silentH * 60
  if (age > stale) out.push({ kind: 'senyap', text: `Tanpa data ${Math.floor(age / 60)} jam (> ${thr.silentH} jam)` })
  if (d.type === 'LDDS75' && d.fill >= thr.fill) out.push({ kind: 'penuh', text: `Isi ${Math.round(d.fill)}% (≥ ${thr.fill}%)` })
  if (d.battV < thr.batt) out.push({ kind: 'baterai', text: `Baterai ${d.battV.toFixed(2)} V (< ${thr.batt} V)` })
  if (d.rssi <= -115 && age <= stale) out.push({ kind: 'sinyal', text: `RSSI ${d.rssi} dBm lemah` })
  return out
}

/* ---------------------------- Warga & insentif ---------------------------- */
export const POIN_RATE = { anorganik: 10, organik: 3 } as const // contoh skema, belum ditetapkan DLH
export const BATAS_HARIAN = 100
export interface Setoran { id: string; ts: number; kategori: 'anorganik' | 'organik'; kg: number; poin: number; lokasi: string }
export interface Warga { id: string; since: string; setoran: Setoran[] }
export function seedWarga(now: number): Warga[] {
  const d = (n: number) => now - n * 86400000
  const mk = (id: string, since: string, items: [number, 'anorganik' | 'organik', number, string][]): Warga => ({
    id, since,
    setoran: items.map(([dd, kategori, kg, lokasi], i) => ({
      id: `${id}-${i}`, ts: d(dd), kategori, kg, poin: Math.min(BATAS_HARIAN, Math.floor(kg * POIN_RATE[kategori])), lokasi,
    })),
  })
  return [
    mk('WRG-K7M2-41', 'Mei 2026', [[2, 'anorganik', 3.4, 'Bank Sampah Klojen'], [9, 'organik', 6.2, 'TPS3R Sampel Lowokwaru'], [16, 'anorganik', 5.1, 'Bank Sampah Klojen'], [23, 'anorganik', 2.8, 'Bank Sampah Klojen']]),
    mk('WRG-R4T9-08', 'Jun 2026', [[1, 'organik', 8.5, 'TPS3R Sampel Kedungkandang'], [8, 'anorganik', 4.7, 'Bank Sampah Sawojajar']]),
    mk('WRG-B2X6-77', 'Mei 2026', [[4, 'anorganik', 9.9, 'Bank Sampah Dinoyo'], [11, 'anorganik', 7.3, 'Bank Sampah Dinoyo'], [19, 'organik', 4.0, 'Bank Sampah Dinoyo']]),
    mk('WRG-H8N3-15', 'Jul 2026', [[6, 'organik', 5.5, 'PDU Sampel Sukun']]),
  ]
}
