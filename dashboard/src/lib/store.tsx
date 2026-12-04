import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  DAYS, HARI, REDUKSI_HULU, TIMBULAN, KECS, KEC_INFO, seedDevices, seedWarga, reconcile, tpaLevel, trukById, tpsById,
  deviceAlerts, POIN_RATE, BATAS_HARIAN, DEFAULT_THR, type Thresholds,
  type Kec, type Device, type D4Row, type D3Add, type Warga, type RecRow, type DayData, type Setoran,
} from './data'
import { mulberry32 } from './format'
import { call, probe, setApiRole } from './api'

export type Role = 'admin' | 'operator' | 'pengelola' | 'petugas' | 'kader' | 'warga' | 'pimpinan'
export type PageId = 'kendali' | 'tps' | 'rit' | 'laporan' | 'aturan' | 'petugas' | 'warga'

export const ROLES: Record<Role, { label: string; short: string; akses: string; pages: PageId[]; edit: { timbang: boolean; hulu: boolean; setoran: boolean; rit: boolean; ambang: boolean } }> = {
  admin: { label: 'Admin DLH Kota Malang', short: 'Admin DLH', akses: 'Admin', pages: ['kendali', 'tps', 'rit', 'laporan', 'aturan', 'petugas', 'warga'], edit: { timbang: true, hulu: true, setoran: true, rit: true, ambang: true } },
  operator: { label: 'Operator UPT TPA Supit Urang', short: 'Operator TPA', akses: 'Operator TPA', pages: ['kendali', 'rit', 'laporan'], edit: { timbang: true, hulu: false, setoran: false, rit: false, ambang: false } },
  pengelola: { label: 'Pengelola KSM / TPS3R', short: 'Pengelola TPS3R', akses: 'Pengelola fasilitas', pages: ['kendali', 'tps', 'laporan'], edit: { timbang: false, hulu: true, setoran: false, rit: false, ambang: false } },
  petugas: { label: 'Petugas / Sopir Angkut', short: 'Petugas angkut', akses: 'Petugas', pages: ['petugas'], edit: { timbang: false, hulu: false, setoran: false, rit: true, ambang: false } },
  kader: { label: 'Kader Lingkungan / Bank Sampah', short: 'Kader', akses: 'Kader', pages: ['warga'], edit: { timbang: false, hulu: false, setoran: true, rit: false, ambang: false } },
  warga: { label: 'Warga Penyetor (ID anonim)', short: 'Warga', akses: 'Baca-saja terbatas', pages: ['warga'], edit: { timbang: false, hulu: false, setoran: false, rit: false, ambang: false } },
  pimpinan: { label: 'Pj. Wali Kota / Sekda / DPRD Komisi C', short: 'Pimpinan', akses: 'Baca-saja', pages: ['kendali', 'laporan'], edit: { timbang: false, hulu: false, setoran: false, rit: false, ambang: false } },
}

export interface Task { id: number; devId: string; name: string; t0: number; emptied: boolean; done: boolean }
export interface MapCmd { id: number; type: 'focus-dev' | 'follow-trip' | 'scene'; devId?: string; tripId?: string; scene?: 'operasi' | 'beban' | 'tpa' }
export interface EventItem { id: number; at: number; level: 'info' | 'warn' | 'alert'; text: string }

export interface Store {
  /** true bila backend /api terjangkau. Bila false, semua data simulasi lokal seperti sebelumnya. */
  online: boolean
  role: Role; setRole: (r: Role) => void
  tab: PageId; setTab: (t: PageId) => void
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
  settings: Thresholds; setSettings: (p: Partial<Thresholds>) => void; resetSettings: () => void
  tasks: Task[]; dispatch: (devId: string) => void
  mapCmd: MapCmd | null; sendMapCmd: (c: Omit<MapCmd, 'id'>) => void; consumeMapCmd: () => void
  toast: { id: number; text: string; level: 'info' | 'ok' | 'warn' } | null; notify: (text: string, level?: 'info' | 'ok' | 'warn') => void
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
  const [tab, setTab] = useState<PageId>('kendali')
  const [settings, setSettingsState] = useState<Thresholds>(DEFAULT_THR)
  const [tasks, setTasks] = useState<Task[]>([])
  const [mapCmd, setMapCmd] = useState<MapCmd | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string; level: 'info' | 'ok' | 'warn' } | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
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
  const evId = useRef(1_000_000)
  const rng = useRef(mulberry32(2026))
  const [online, setOnline] = useState(false)
  const onlineRef = useRef(false)
  const notifyRef = useRef<(t: string, l?: 'info' | 'ok' | 'warn') => void>(() => {})
  /** Kirim perubahan ke server tanpa menahan UI. Gagal -> data tetap ada lokal dan pengguna diberi tahu. */
  const push = useCallback((label: string, req: () => Promise<unknown>) => {
    if (!onlineRef.current) return
    req().catch((e: Error) => notifyRef.current(`${label} belum tersimpan di server: ${e.message}`, 'warn'))
  }, [])

  const pushEvent = useCallback((level: EventItem['level'], text: string, at?: number) => {
    setEvents(e => [{ id: evId.current++, at: at ?? Date.now(), level, text }, ...e].slice(0, 40))
  }, [])

  const setRole = useCallback((r: Role) => {
    setRoleState(r)
    if (onlineRef.current) setApiRole(r)
    setTab(t => (ROLES[r].pages.includes(t) ? t : ROLES[r].pages[0]))
  }, [])

  /* Simulasi telemetri: 1 detik nyata = 1 menit simulasi */
  const thrRef = useRef(settings)
  useEffect(() => { thrRef.current = settings }, [settings])
  const devRef = useRef(devices)
  const simRef = useRef(simNow)
  useEffect(() => { devRef.current = devices }, [devices])

  /* Muat keadaan dari backend. Saat data langsung (simulasi dipercepat) menyala, status perangkat lokal tidak ditimpa. */
  const loadServer = useCallback(async (first: boolean) => {
    const [st, dv, ev, tpa, rit] = await Promise.all([
      call<{ settings: Thresholds }>('GET', '/settings'),
      call<{ devices: Device[] }>('GET', '/devices'),
      call<{ events: EventItem[] }>('GET', '/events?limit=40'),
      call<{ weighings: (D4Row & { tpsId: string | null })[] }>('GET', '/tpa/weighings'),
      call<{ rit: { id: string; truckId: string; tpsId: string; tujuan: 'TPA' | 'TPS3R' | 'PDU'; ts: number; foto: boolean; offlineCreated: boolean }[] }>('GET', '/rit'),
    ])
    setSettingsState(st.settings)
    if (first || !live) { devRef.current = dv.devices; setDevices(dv.devices) }
    setEvents(ev.events)
    setManual(tpa.weighings.filter(w => w.manual).map(w => ({ ...w, tpsId: w.tpsId ?? 'TPS-01', scanned: false })))
    setD3(rit.rit.filter(r => r.id.startsWith('D3-add-')).map(r => ({ id: r.id, truckId: r.truckId, tpsId: r.tpsId, tujuan: r.tujuan, ts: r.ts, foto: r.foto, synced: true, offlineCreated: r.offlineCreated })))
    if (first) {
      const ws = await Promise.all(warga.map(w => call<Warga>('GET', `/warga/${w.id}`).catch(() => null)))
      setWarga(cur => cur.map((w, i) => (ws[i] ? { id: w.id, since: w.since, setoran: ws[i]!.setoran } : w)))
    }
  }, [live, warga])
  const loadRef = useRef(loadServer)
  useEffect(() => { loadRef.current = loadServer }, [loadServer])
  useEffect(() => {
    let dead = false
    ;(async () => {
      if (!(await probe())) return
      await setApiRole(role)
      try { await loadRef.current(true) } catch { return }
      if (dead) return
      onlineRef.current = true
      setOnline(true)
    })()
    return () => { dead = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!online || live) return
    const h = setInterval(() => { loadRef.current(false).catch(() => {}) }, 15000)
    return () => clearInterval(h)
  }, [online, live])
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
          if (d.fill < thrRef.current.fill && n.fill >= thrRef.current.fill) fresh.push(`${d.name} mencapai ${Math.round(n.fill)}% (≥ ${thrRef.current.fill}%). Notifikasi dikirim ke petugas.`)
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

  const alerts = useMemo(() => devices.flatMap(d => deviceAlerts(d, simNow, settings).map(a => ({ devId: d.id, name: d.name, kind: a.kind, text: a.text }))), [devices, simNow, settings])

  const addHuluKg = useCallback((devId: string, kat: 'organik' | 'anorganik' | 'residu', kg: number) => {
    setDevices(ds => ds.map(d => d.id === devId && d.weights ? { ...d, weights: { ...d.weights, [kat]: d.weights[kat] + kg }, lastSeenAt: Date.now() } : d))
    if (kat !== 'residu') setHuluExtra(x => x + kg / 1000)
    push('Penimbangan hulu', () => call('POST', '/hulu/weighings', { deviceId: devId, kategori: kat, kg }))
    pushEvent('info', `Penimbangan hulu dicatat: ${kg} kg ${kat} (${devId}).`)
  }, [pushEvent, push])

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
    if (onlineRef.current) {
      call<{ id: string }>('POST', '/tpa/weighings', { truckId, bruto, tara }).then(r => setManual(m => m.map(x => (x.id === row.id ? { ...x, id: r.id } : x)))).catch((e: Error) => {
        setManual(m => m.filter(x => x.id !== row.id))
        notifyRef.current(`Timbangan ditolak server: ${e.message}`, 'warn')
      })
    }
    pushEvent('info', `Input manual operator: ${truckId}, neto ${neto.toFixed(2)} ton. Beban TPA harian dihitung ulang.`)
    return null
  }, [pushEvent])

  const addRit = useCallback((a: { truckId: string; tpsId: string; tujuan: 'TPA' | 'TPS3R' | 'PDU'; foto: boolean }) => {
    const item: D3Add = { id: `D3-add-${Date.now()}-${Math.floor(Math.random() * 1e4)}`, ...a, ts: Date.now(), synced: !offline, offlineCreated: offline }
    setD3(l => [item, ...l])
    if (!offline) {
      push('Ritasi', () => call('POST', '/rit', { id: item.id, truckId: a.truckId, tpsId: a.tpsId, tujuan: a.tujuan, foto: a.foto, ts: item.ts }))
      const tps = tpsById(a.tpsId)
      pushEvent('info', `Ritasi ${a.truckId} dari ${tps.name} → ${a.tujuan} tersimpan di D3.`)
      if (a.tujuan === 'TPA') resetDevice(tps.id)
    }
    function resetDevice(tpsId: string) {
      setDevices(ds => ds.map(d => d.tpsId === tpsId ? { ...d, fill: 6 } : d))
    }
  }, [offline, pushEvent, push])

  const syncQueue = useCallback(() => {
    const pending = d3Added.filter(x => !x.synced)
    if (pending.length) push('Antrean offline', () => call('POST', '/rit/sync', { items: pending.map(x => ({ id: x.id, truckId: x.truckId, tpsId: x.tpsId, tujuan: x.tujuan, foto: x.foto, ts: x.ts })) }))
    setD3(l => l.map(x => x.synced ? x : { ...x, synced: true }))
    setDevices(ds => ds.map(d => {
      const hit = d3Added.find(x => !x.synced && x.tujuan === 'TPA' && x.tpsId === d.tpsId)
      return hit ? { ...d, fill: 6 } : d
    }))
    pushEvent('info', 'Antrean offline disinkronkan ke server. Rekonsiliasi dihitung ulang.')
  }, [d3Added, pushEvent, push])

  const addSetoran = useCallback((id: string, kategori: 'anorganik' | 'organik', kg: number, lokasi: string) => {
    const w = warga.find(x => x.id === id)
    if (!w || !(kg > 0)) return null
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0)
    const sudah = w.setoran.filter(s => s.ts >= todayStart.getTime()).reduce((a, s) => a + s.poin, 0)
    const mentah = Math.floor(kg * POIN_RATE[kategori])
    const poin = Math.max(0, Math.min(mentah, BATAS_HARIAN - sudah))
    const s: Setoran = { id: `${id}-${Date.now()}`, ts: Date.now(), kategori, kg, poin, lokasi }
    setWarga(ws => ws.map(x => x.id === id ? { ...x, setoran: [s, ...x.setoran] } : x))
    push('Setoran', () => call('POST', `/warga/${id}/setoran`, { kategori, kg, lokasi }))
    pushEvent('info', `Setoran ${kg} kg ${kategori} untuk ${id}: +${poin} poin.`)
    return { poin, capped: poin < mentah }
  }, [warga, pushEvent, push])

  const notify = useCallback((text: string, level: 'info' | 'ok' | 'warn' = 'info') => {
    setToast({ id: evId.current++, text, level })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 4200)
  }, [])
  useEffect(() => { notifyRef.current = notify }, [notify])
  const setSettings = useCallback((p: Partial<Thresholds>) => {
    setSettingsState(x => ({ ...x, ...p }))
    push('Ambang', () => call('PUT', '/settings', p))
  }, [push])
  const resetSettings = useCallback(() => {
    setSettingsState(DEFAULT_THR)
    push('Ambang', () => call('PUT', '/settings', DEFAULT_THR))
  }, [push])
  const sendMapCmd = useCallback((c: Omit<MapCmd, 'id'>) => { setMapCmd({ ...c, id: evId.current++ }); setTab('kendali') }, [])
  const consumeMapCmd = useCallback(() => setMapCmd(null), [])

  const dispatch = useCallback((devId: string) => {
    const d = devRef.current.find(x => x.id === devId); if (!d) return
    setTasks(ts => {
      if (ts.some(t => t.devId === devId && !t.done)) return ts
      return [...ts, { id: evId.current++, devId, name: d.name, t0: Date.now(), emptied: false, done: false }]
    })
    pushEvent('info', `Tugas angkut dibuat untuk ${d.name}. Truk berangkat dari TPA.`)
    push('Kirim truk', () => call('POST', '/dispatch', { deviceId: devId }))
    notify(`Truk angkut dikirim ke ${d.name}.`, 'ok')
  }, [pushEvent, notify, push])
  useEffect(() => {
    if (!tasks.some(t => !t.done)) return
    const h = setInterval(() => {
      const now = Date.now()
      setTasks(ts => ts.map(t => {
        if (t.done) return t
        const e = (now - t.t0) / 1000
        if (e >= 11 && !t.emptied) {
          setDevices(ds => ds.map(d => d.id === t.devId ? { ...d, fill: 6, lastSeenAt: simRef.current } : d))
          pushEvent('info', `${t.name} dikosongkan oleh truk angkut. Sensor mengirim keterisian baru.`)
          return { ...t, emptied: true }
        }
        if (e >= 19) { return { ...t, done: true } }
        return t
      }).filter(t => !t.done || now - t.t0 < 30000))
    }, 400)
    return () => clearInterval(h)
  }, [tasks, pushEvent])

  const value: Store = {
    online, settings, setSettings, resetSettings, tasks, dispatch, mapCmd, sendMapCmd, consumeMapCmd, toast, notify,
    role, setRole, tab, setTab, kec, setKec, dayIdx, setDayIdx, day, isToday,
    tpa, hulu, timbulan, selisih, recRows, tanpaRitasi, kecStats,
    devices, simNow, live, setLive, events, alerts, addHuluKg,
    manualRows, addManual, d3Added, offline, setOffline, addRit, syncQueue, warga, addSetoran,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export { tpaLevel, TIMBULAN, REDUKSI_HULU }
