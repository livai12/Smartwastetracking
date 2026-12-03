import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  DAYS, HARI, REDUKSI_HULU, TIMBULAN, KECS, KEC_INFO, seedDevices, seedWarga, reconcile, tpaLevel, trukById, tpsById,
  deviceAlerts, POIN_RATE, BATAS_HARIAN,
  type Kec, type Device, type D4Row, type D3Add, type Warga, type RecRow, type DayData, type Setoran,
} from './data'
import { mulberry32 } from './format'

export type Role = 'admin' | 'operator' | 'pengelola' | 'petugas' | 'kader' | 'warga' | 'pimpinan'
export type TabId = 'ringkasan' | 'telemetri' | 'rekonsiliasi' | 'lapangan' | 'rancangan'

export const ROLES: Record<Role, { label: string; short: string; akses: string; tabs: TabId[]; edit: { timbang: boolean; hulu: boolean; setoran: boolean; rit: boolean; ambang: boolean } }> = {
  admin: { label: 'Admin DLH Kota Malang', short: 'Admin DLH', akses: 'Admin', tabs: ['ringkasan', 'telemetri', 'rekonsiliasi', 'lapangan', 'rancangan'], edit: { timbang: true, hulu: true, setoran: true, rit: true, ambang: true } },
  operator: { label: 'Operator UPT TPA Supit Urang', short: 'Operator TPA', akses: 'Operator TPA', tabs: ['ringkasan', 'rekonsiliasi', 'rancangan'], edit: { timbang: true, hulu: false, setoran: false, rit: false, ambang: false } },
  pengelola: { label: 'Pengelola KSM / TPS3R', short: 'Pengelola TPS3R', akses: 'Pengelola fasilitas', tabs: ['ringkasan', 'telemetri', 'rancangan'], edit: { timbang: false, hulu: true, setoran: false, rit: false, ambang: false } },
  petugas: { label: 'Petugas / Sopir Angkut', short: 'Petugas angkut', akses: 'Petugas', tabs: ['lapangan'], edit: { timbang: false, hulu: false, setoran: false, rit: true, ambang: false } },
  kader: { label: 'Kader Lingkungan / Bank Sampah', short: 'Kader', akses: 'Kader', tabs: ['lapangan'], edit: { timbang: false, hulu: false, setoran: true, rit: false, ambang: false } },
  warga: { label: 'Warga Penyetor (ID anonim)', short: 'Warga', akses: 'Baca-saja terbatas', tabs: ['lapangan'], edit: { timbang: false, hulu: false, setoran: false, rit: false, ambang: false } },
  pimpinan: { label: 'Pj. Wali Kota / Sekda / DPRD Komisi C', short: 'Pimpinan', akses: 'Baca-saja', tabs: ['ringkasan', 'rancangan'], edit: { timbang: false, hulu: false, setoran: false, rit: false, ambang: false } },
}

export interface EventItem { id: number; at: number; level: 'info' | 'warn' | 'alert'; text: string }

interface Store {
  role: Role; setRole: (r: Role) => void
  tab: TabId; setTab: (t: TabId) => void
  kec: Kec | 'Semua'; setKec: (k: Kec | 'Semua') => void
  dayIdx: number; setDayIdx: (i: number) => void
  day: DayData
  isToday: boolean
  // turunan neraca
  tpa: number; hulu: number; timbulan: number; selisih: number
  recRows: RecRow[]
  tanpaRitasi: number
  kecStats: { kec: Kec; timbulan: number; hulu: number; tpa: number; residu: number }[]
  // perangkat
  devices: Device[]; simNow: number; live: boolean; setLive: (b: boolean) => void
  events: EventItem[]
  alerts: { devId: string; name: string; kind: string; text: string }[]
  addHuluKg: (devId: string, kat: 'organik' | 'anorganik' | 'residu', kg: number) => void
  // rekonsiliasi
  manualRows: D4Row[]; addManual: (truckId: string, bruto: number, tara: number) => string | null
  d3Added: D3Add[]
  // lapangan
  offline: boolean; setOffline: (b: boolean) => void
  addRit: (a: { truckId: string; tpsId: string; tujuan: 'TPA' | 'TPS3R' | 'PDU'; foto: boolean }) => void
  syncQueue: () => void
  // warga
  warga: Warga[]
  addSetoran: (id: string, kategori: 'anorganik' | 'organik', kg: number, lokasi: string) => { poin: number; capped: boolean } | null
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider hilang')
  return s
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>('admin')
  const [tab, setTab] = useState<TabId>('ringkasan')
  const [kec, setKec] = useState<Kec | 'Semua'>('Semua')
  const [dayIdx, setDayIdx] = useState(HARI - 1)
  const [manualRows, setManual] = useState<D4Row[]>([])
  const [d3Added, setD3] = useState<D3Add[]>([])
  const [offline, setOffline] = useState(false)
  const [live, setLive] = useState(true)
  const [simNow, setSimNow] = useState(() => Date.now())
  const [devices, setDevices] = useState<Device[]>(() => seedDevices(Date.now()))
  const [events, setEvents] = useState<EventItem[]>([])
  const [warga, setWarga] = useState<Warga[]>(() => seedWarga(Date.now()))
  const [huluExtra, setHuluExtra] = useState(0) // ton
  const evId = useRef(1)
  const rng = useRef(mulberry32(2026))

  const pushEvent = useCallback((level: EventItem['level'], text: string, at?: number) => {
    setEvents(e => [{ id: evId.current++, at: at ?? Date.now(), level, text }, ...e].slice(0, 40))
  }, [])

  const setRole = useCallback((r: Role) => {
    setRoleState(r)
    setTab(t => (ROLES[r].tabs.includes(t) ? t : ROLES[r].tabs[0]))
  }, [])

  /* Simulasi telemetri: 1 detik nyata = 1 menit simulasi */
  const devRef = useRef(devices)
  const simRef = useRef(simNow)
  useEffect(() => { devRef.current = devices }, [devices])
  useEffect(() => {
    if (!live) return
    const h = setInterval(() => {
      const next = simRef.current + 60000
      simRef.current = next
      const r = rng.current
      const fresh: string[] = []
      const ds = devRef.current.map(d => {
        if (d.rssi === -119) return d // node senyap: tidak mengirim
        if (next - d.lastSeenAt < d.intervalMin * 60000) return d
        const n = { ...d, lastSeenAt: next, rssi: Math.max(-114, Math.min(-60, d.rssi + Math.round((r() - 0.5) * 4))), snr: Math.round((d.snr + (r() - 0.5)) * 10) / 10 }
        if (d.type === 'LDDS75') {
          n.fill = Math.min(99, d.fill + r() * 2.4)
          if (d.fill < 80 && n.fill >= 80) fresh.push(`${d.name} mencapai ${Math.round(n.fill)}% (≥ 80%). Notifikasi dikirim ke petugas.`)
        } else if (d.weights) {
          n.weights = { organik: d.weights.organik + Math.round(r() * 14), anorganik: d.weights.anorganik + Math.round(r() * 5), residu: d.weights.residu + Math.round(r() * 7) }
        }
        return n
      })
      devRef.current = ds
      setDevices(ds)
      setSimNow(next)
      fresh.forEach(t => pushEvent('alert', t, next))
    }, 1000)
    return () => clearInterval(h)
  }, [live, pushEvent])

  const day = DAYS[dayIdx]
  const isToday = dayIdx === HARI - 1

  const recRows = useMemo(() => reconcile(day, manualRows, d3Added), [day, manualRows, d3Added])
  const tanpaRitasi = useMemo(() => recRows.reduce((a, r) => a + r.selisih, 0), [recRows])

  const manualSum = isToday ? manualRows.reduce((a, r) => a + r.neto, 0) : 0
  const tpa = Math.round((day.tpa + manualSum) * 100) / 100
  const hulu = Math.round((day.hulu + (isToday ? huluExtra : 0)) * 100) / 100
  const timbulan = day.timbulan
  const selisih = Math.round((timbulan - hulu - tpa) * 100) / 100

  const kecStats = useMemo(() => {
    const tpaBy = Object.fromEntries(KECS.map(k => [k, 0])) as Record<Kec, number>
    recRows.forEach(r => { tpaBy[tpsById(r.tpsId).kec] += r.neto })
    return KECS.map(k => {
      const t = timbulan * KEC_INFO[k].share
      return { kec: k, timbulan: t, hulu: day.kecHulu[k], tpa: tpaBy[k], residu: (tpaBy[k] / t) * 100 }
    })
  }, [recRows, timbulan, day])

  const alerts = useMemo(() => devices.flatMap(d => deviceAlerts(d, simNow).map(a => ({ devId: d.id, name: d.name, kind: a.kind, text: a.text }))), [devices, simNow])

  const addHuluKg = useCallback((devId: string, kat: 'organik' | 'anorganik' | 'residu', kg: number) => {
    setDevices(ds => ds.map(d => d.id === devId && d.weights ? { ...d, weights: { ...d.weights, [kat]: d.weights[kat] + kg }, lastSeenAt: Date.now() } : d))
    if (kat !== 'residu') setHuluExtra(x => x + kg / 1000)
    pushEvent('info', `Penimbangan hulu dicatat: ${kg} kg ${kat} (${devId}).`)
  }, [pushEvent])

  const addManual = useCallback((truckId: string, bruto: number, tara: number) => {
    const truk = trukById(truckId)
    if (!truk) return 'Pilih truk dari master armada.'
    if (!(bruto > 0) || !(tara > 0)) return 'Berat bruto dan tara harus lebih dari 0.'
    if (bruto <= tara) return 'Berat bruto harus lebih besar dari tara.'
    if (bruto > 40) return 'Berat bruto di luar rentang wajar (maks 40 ton).'
    const neto = Math.round((bruto - tara) * 100) / 100
    const now = new Date()
    const row: D4Row = {
      id: `D4-man-${Date.now()}`, time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      truckId, plate: truk.plat, tpsId: 'TPS-01', bruto, tara, neto, scanned: false, manual: true,
    }
    setManual(m => [...m, row])
    pushEvent('info', `Input manual operator: ${truckId}, neto ${neto.toFixed(2)} ton. Beban TPA harian dihitung ulang.`)
    return null
  }, [pushEvent])

  const addRit = useCallback((a: { truckId: string; tpsId: string; tujuan: 'TPA' | 'TPS3R' | 'PDU'; foto: boolean }) => {
    const item: D3Add = { id: `D3-add-${Date.now()}-${Math.floor(Math.random() * 1e4)}`, ...a, ts: Date.now(), synced: !offline, offlineCreated: offline }
    setD3(l => [item, ...l])
    if (!offline) {
      const tps = tpsById(a.tpsId)
      pushEvent('info', `Ritasi ${a.truckId} dari ${tps.name} → ${a.tujuan} tersimpan di D3.`)
      if (a.tujuan === 'TPA') resetDevice(tps.id)
    }
    function resetDevice(tpsId: string) {
      setDevices(ds => ds.map(d => d.tpsId === tpsId ? { ...d, fill: 6 } : d))
    }
  }, [offline, pushEvent])

  const syncQueue = useCallback(() => {
    setD3(l => l.map(x => x.synced ? x : { ...x, synced: true }))
    setDevices(ds => ds.map(d => {
      const hit = d3Added.find(x => !x.synced && x.tujuan === 'TPA' && x.tpsId === d.tpsId)
      return hit ? { ...d, fill: 6 } : d
    }))
    pushEvent('info', 'Antrean offline disinkronkan ke server. Rekonsiliasi dihitung ulang.')
  }, [d3Added, pushEvent])

  const addSetoran = useCallback((id: string, kategori: 'anorganik' | 'organik', kg: number, lokasi: string) => {
    const w = warga.find(x => x.id === id)
    if (!w || !(kg > 0)) return null
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0)
    const sudah = w.setoran.filter(s => s.ts >= todayStart.getTime()).reduce((a, s) => a + s.poin, 0)
    const mentah = Math.floor(kg * POIN_RATE[kategori])
    const poin = Math.max(0, Math.min(mentah, BATAS_HARIAN - sudah))
    const s: Setoran = { id: `${id}-${Date.now()}`, ts: Date.now(), kategori, kg, poin, lokasi }
    setWarga(ws => ws.map(x => x.id === id ? { ...x, setoran: [s, ...x.setoran] } : x))
    pushEvent('info', `Setoran ${kg} kg ${kategori} untuk ${id}: +${poin} poin.`)
    return { poin, capped: poin < mentah }
  }, [warga, pushEvent])

  const value: Store = {
    role, setRole, tab, setTab, kec, setKec, dayIdx, setDayIdx, day, isToday,
    tpa, hulu, timbulan, selisih, recRows, tanpaRitasi, kecStats,
    devices, simNow, live, setLive, events, alerts, addHuluKg,
    manualRows, addManual, d3Added, offline, setOffline, addRit, syncQueue, warga, addSetoran,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export { tpaLevel, TIMBULAN, REDUKSI_HULU }
