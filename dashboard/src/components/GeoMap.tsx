import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import type { Map as MLMap, Marker, GeoJSONSource, Popup } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { KEC_GEOJSON, KOTA_GEOJSON, type LngLat } from '../lib/geo'
import { GATEWAYS, KAPASITAS_TPA, TPA_POS, deviceAlerts, tpsById, type Device, type Kec, type Thresholds } from '../lib/data'
import { nf } from '../lib/format'
import { cn } from './ui'
import { METRIC_META, type Metric, type KecStat } from '../lib/mapmeta'
import { LANDFILL, ROUTES, WEIGH } from '../lib/routes'
import { CLOCK_END, CLOCK_START, buildTrips, fmtClock, positionOf, tonnageAt, dispatchPos, baseOf, type RowLike, type Trip, type Pos } from '../lib/fleet'
import type { MapCmd, Task } from '../lib/store'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

maplibregl.setWorkerUrl(workerUrl)

/* Warna literal untuk MapLibre (tidak membaca CSS variable). Sama dengan token di index.css. */
const C = { leaf: '#6fd49a', mid: '#2fae6e', deep: '#0f6b3f', ink: '#12261b', ok: '#178a52', warn: '#b7791f', alert: '#c2410c', crit: '#9f1d1d', mute: '#9db8a6', pale: '#a9d9bd' }
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'
const DEM_TILES = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png']
const SIM_MIN_PER_SEC = 3 // 1x: 3 menit simulasi per detik nyata (sehari penuh sekitar 3,7 menit)
const PILE_M_PER_TON = 0.12 // tinggi timbunan terskala, bukan volume

export type Scene = 'operasi' | 'beban' | 'tpa'
export interface Layers { sensor: boolean; armada: boolean; rute: boolean; gateway: boolean }
export const DEFAULT_LAYERS: Layers = { sensor: true, armada: true, rute: true, gateway: false }
type FC = { type: 'FeatureCollection'; features: never[] }

interface Props {
  height?: number
  kec: Kec | 'Semua'
  onKec?: (k: Kec | 'Semua') => void
  stats: KecStat[]
  tpa: number
  devices: Device[]
  selected: string | null
  onSelect: (id: string | null) => void
  now: number
  thr: Thresholds
  tasks: Task[]
  scene: Scene
  onScene: (s: Scene) => void
  layers: Layers
  onLayers: (l: Layers) => void
  rows: RowLike[]
  command: MapCmd | null
  onCommandDone: () => void
}

const reducedMotion = () => typeof window !== 'undefined' && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off')

function circle([lng, lat]: LngLat, r: number, n = 20): [number, number][] {
  const out: [number, number][] = []
  const dLat = r / 111320, dLng = r / (111320 * Math.cos((lat * Math.PI) / 180))
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; out.push([lng + Math.cos(a) * dLng, lat + Math.sin(a) * dLat]) }
  return out
}
const poly = (ring: [number, number][], props: Record<string, unknown>) => ({ type: 'Feature' as const, properties: props, geometry: { type: 'Polygon' as const, coordinates: [ring] } })
const fc = (features: unknown[]) => ({ type: 'FeatureCollection' as const, features }) as unknown as FC
function bboxOf(f: { geometry: { type: string; coordinates: unknown } }) {
  const pts: number[][] = []
  const walk = (a: unknown): void => { if (Array.isArray(a) && typeof a[0] === 'number') pts.push(a as number[]); else (a as unknown[]).forEach(walk) }
  walk(f.geometry.coordinates)
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]] as [LngLat, LngLat]
}
const KOTA_BOUNDS = bboxOf(KOTA_GEOJSON)

type CamOpts = { map: MLMap; bb: [LngLat, LngLat]; ringkasan: boolean; flat: boolean; ms: number; pitch?: number; bearing?: number }
/** Hitung pusat dan zoom agar kotak bb memenuhi sekitar 80% area tampak, memperhitungkan miring 3D dan panel kiri. */
function fitView({ map, bb, ringkasan, flat, ms, pitch = 58, bearing = -22 }: CamOpts) {
  const el = map.getContainer(), w = el.clientWidth, h = el.clientHeight
  const padL = ringkasan && w >= 1024 ? 310 : 0
  const availW = Math.max(200, w - padL - 48), availH = Math.max(200, h - 48)
  const lat = (bb[0][1] + bb[1][1]) / 2
  const wM = (bb[1][0] - bb[0][0]) * 111320 * Math.cos((lat * Math.PI) / 180), hM = (bb[1][1] - bb[0][1]) * 110574
  const mpp = Math.max(wM / (0.8 * availW), (hM * (flat ? 1 : 0.62)) / (0.8 * availH)) * 2.1
  const zoom = Math.min(14.5, Math.max(9, Math.log2((156543 * Math.cos((lat * Math.PI) / 180)) / mpp)))
  map.easeTo({ center: [(bb[0][0] + bb[1][0]) / 2, (bb[0][1] + bb[1][1]) / 2], zoom, pitch: flat ? 0 : pitch, bearing: flat ? 0 : bearing, padding: { left: padL, top: 0, right: 0, bottom: 0 }, duration: ms })
}

function shade(t: number) {
  const a = [190, 238, 208], b = [20, 120, 72]
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`
}

/** Dua kotak (bak dan kabin) berarah bearing, ukuran diperbesar S kali agar terlihat pada zoom kota. */
function truckPolys(pos: Pos, S: number, color: string, id: string) {
  const th = (pos.bearing * Math.PI) / 180
  const f = [Math.sin(th), Math.cos(th)], r = [Math.cos(th), -Math.sin(th)]
  const lat = pos.p[1]
  const kx = 1 / (111320 * Math.cos((lat * Math.PI) / 180)), ky = 1 / 110574
  const corner = (a: number, b: number): [number, number] => [pos.p[0] + (a * f[0] + b * r[0]) * kx, pos.p[1] + (a * f[1] + b * r[1]) * ky]
  const L = 7.5 * S, W = 2.5 * S, split = 0.18 * L
  const rect = (a0: number, a1: number): [number, number][] => [corner(a0, -W / 2), corner(a1, -W / 2), corner(a1, W / 2), corner(a0, W / 2), corner(a0, -W / 2)]
  return [
    poly(rect(-0.5 * L, split), { id, k: 'bak', c: color, h: 2.9 * S }),
    poly(rect(split, 0.5 * L), { id, k: 'kabin', c: C.ink, h: 2.3 * S }),
  ]
}
/* ---------------------------- Miniatur TPS 3D ---------------------------- */
/** Pada zoom kota model dibesarkan agar tetap terbaca (lebar sekitar 90 px). Mulai zoom ~19,5 ia mengecil ke 1,6x ukuran nyata. */
const TPS_MIN_ZOOM = 14.2
const NEAR_K = 3 // skala model saat kamera cukup dekat untuk melihat detail TPS
const kForZoom = (z: number) => {
  const mpp = (156543.03 * Math.cos((TPA_POS.lat * Math.PI) / 180)) / Math.pow(2, z)
  return Math.round(Math.min(40, Math.max(1.6, (90 * mpp) / 12)) * 10) / 10
}
const hash01 = (str: string) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) } return ((h >>> 0) % 1000) / 1000 }

/**
 * Satu TPS dalam meter lokal (x timur, y utara, sisi terbuka menghadap selatan), diskalakan K:
 * pelataran, dinding dua warna, atap separuh belakang, tiga tong pilah, kontainer arm-roll berongga berisi
 * timbunan setinggi level sensor, tiang dengan kepala sensor ultrasonik dan sinarnya.
 */
function tpsModel(d: { id: string; name: string; lng: number; lat: number; fill: number }, K: number, level: string, dim: boolean, stale: boolean, tip: string) {
  const kx = 1 / (111320 * Math.cos((d.lat * Math.PI) / 180)), ky = 1 / 110574
  const P = (x: number, y: number): [number, number] => [d.lng + x * K * kx, d.lat + y * K * ky]
  const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1), P(x0, y0)]
  const out: unknown[] = []
  const box = (k: string, x0: number, y0: number, x1: number, y1: number, b: number, h: number, c: string, hole?: [number, number, number, number]) => {
    const ring = rect(x0, y0, x1, y1)
    const rings = hole ? [ring, rect(hole[0], hole[1], hole[2], hole[3]).reverse()] : [ring]
    out.push({ type: 'Feature', properties: { id: d.id, k, c: dim ? C.mute : c, b: b * K, h: h * K, tip }, geometry: { type: 'Polygon', coordinates: rings } })
  }
  const WALL = 3.0, RIM = 2.0
  box('apron', -8, -10, 8, -4.2, 0, 0.08, '#b9c5bd')
  box('slab', -6.6, -4.6, 6.6, 4.6, 0, 0.25, '#cfd8d2')
  // dinding belakang, kiri, kanan: bagian bawah gelap, atas terang
  for (const [x0, y0, x1, y1] of [[-6, 3.6, 6, 4], [-6, -4, -5.6, 4], [5.6, -4, 6, 4]] as const) {
    box('wall', x0, y0, x1, y1, 0.25, 1.1, '#8fa398')
    box('wall', x0, y0, x1, y1, 1.1, WALL, '#f3f1ea')
  }
  // tong pilah di bawah atap: organik, anorganik, residu
  ;[[-3, '#2fae6e'], [0, '#d9a21b'], [3, '#6b7d73']].forEach(([cx, col]) => {
    box('bin', (cx as number) - 0.45, 1.9, (cx as number) + 0.45, 2.8, 0.25, 1.1, col as string)
    box('bin', (cx as number) - 0.5, 1.85, (cx as number) + 0.5, 2.85, 1.1, 1.25, '#2b3a31')
  })
  box('roof', -6.4, 0.6, 6.4, 4.4, WALL, 3.3, dim ? C.mute : C.deep)
  box('post', -6.15, 0.65, -5.85, 0.95, 0.25, WALL, '#8fa398')
  box('post', 5.85, 0.65, 6.15, 0.95, 0.25, WALL, '#8fa398')
  // kontainer arm-roll (berongga) dan timbunan di dalamnya
  const ix0 = -3.8, ix1 = 3.8, iy0 = -3.2, iy1 = -0.8
  box('container', -4.2, -3.6, 4.2, -0.4, 0.25, RIM + 0.25, '#3b6f8c', [ix0, iy0, ix1, iy1])
  box('container', -4.2, -3.6, 4.2, -3.5, RIM + 0.25, RIM + 0.4, '#2c5670')
  const fillH = 0.2 + (Math.max(0, Math.min(100, d.fill)) / 100) * 1.55
  const wc = stale ? C.mute : level
  const cols = 6, rows = 2, cw = (ix1 - ix0) / cols, rh = (iy1 - iy0) / rows
  let surface = 0
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const jitter = (hash01(`${d.id}${i}${j}`) - 0.5) * 0.28
    const h = Math.max(0.15, Math.min(RIM - 0.05, fillH + jitter))
    surface = Math.max(surface, h)
    box('waste', ix0 + i * cw, iy0 + j * rh, ix0 + (i + 1) * cw, iy0 + (j + 1) * rh, 0.25, 0.25 + h, wc)
  }
  // tiang sensor, lengan, kepala ultrasonik, lampu status, dan sinar ukur
  box('pole', 4.45, -2.15, 4.75, -1.85, 0.25, 3.7, '#33433a')
  box('arm', 0, -2.07, 4.6, -1.93, 3.4, 3.55, '#33433a')
  box('head', -0.3, -2.3, 0.3, -1.7, 2.9, 3.55, C.ink)
  box('led', -0.12, -2.12, 0.12, -1.88, 3.55, 3.7, stale ? C.mute : level)
  if (!stale && !dim) {
    const top = 2.9, bot = 0.25 + surface
    for (let t = 0; t < 3; t++) {
      const a = top - ((top - bot) * t) / 3, b = top - ((top - bot) * (t + 1)) / 3, w = 0.18 + t * 0.5
      out.push({ type: 'Feature', properties: { id: d.id, k: 'beam', c: '#8fe3b4', b: b * K, h: a * K, tip }, geometry: { type: 'Polygon', coordinates: [rect(-w, -2 - w, w, -2 + w)] } })
    }
  }
  return out
}
const PHASE_LABEL = { jalan: 'Menuju TPA, bermuatan', timbang: 'Ditimbang di jembatan timbang', bongkar: 'Membongkar di TPA', kembali: 'Kembali ke TPS, kosong' } as const


const SENS_OK = C.ok
export default function GeoMap(p: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MLMap | null>(null)
  const markers = useRef<Map<string, { m: Marker; el: HTMLButtonElement }>>(new Map())
  const popup = useRef<Popup | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [ready, setReady] = useState(false)
  const [zk, setZk] = useState(() => kForZoom(11))
  const [flat, setFlat] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [metric, setMetric] = useState<Metric>('timbulan')
  const cb = useRef(p); cb.current = p
  const firstFit = useRef(true)
  const { scene, layers } = p
  const sceneRef = useRef(scene); sceneRef.current = scene
  const layersRef = useRef(layers); layersRef.current = layers

  /* ---- armada: satu jam simulasi menggerakkan semua truk, timbangan, dan timbunan ---- */
  const trips = useMemo<Trip[]>(() => buildTrips(p.rows.filter(r => p.kec === 'Semua' || tpsById(r.tpsId).kec === p.kec)), [p.rows, p.kec])
  const tripsRef = useRef(trips); tripsRef.current = trips
  const tasksRef = useRef(p.tasks); tasksRef.current = p.tasks
  const devsRef = useRef(p.devices); devsRef.current = p.devices
  const clock = useRef({ min: CLOCK_START, playing: false, speed: 1, dirty: true })
  const [ui, setUi] = useState({ min: CLOCK_START, playing: false, speed: 1 })
  const follow = useRef<{ id: string | null; since: number; bearing: number }>({ id: null, since: 0, bearing: 0 })
  const [followId, setFollowId] = useState<string | null>(null)
  const orbit = useRef(false)
  const [orbitOn, setOrbitOn] = useState(false)

  const setPlaying = useCallback((v: boolean) => { clock.current.playing = v; setUi(u => ({ ...u, playing: v })) }, [])
  const setSpeed = useCallback((v: number) => { clock.current.speed = v; setUi(u => ({ ...u, speed: v })) }, [])
  const setMin = useCallback((m: number) => { clock.current.min = m; clock.current.dirty = true; setUi(u => ({ ...u, min: m })) }, [])
  const stopFollow = useCallback(() => { follow.current.id = null; setFollowId(null) }, [])
  const startFollow = useCallback((id: string) => {
    const map = mapRef.current; const t = tripsRef.current.find(x => x.id === id); if (!map || !t) return
    const pos = positionOf(t, clock.current.min); if (!pos) return
    orbit.current = false; setOrbitOn(false)
    follow.current = { id, since: performance.now(), bearing: pos.bearing }
    setFollowId(id)
    map.flyTo({ center: pos.p, zoom: Math.max(map.getZoom(), 16), pitch: 64, bearing: pos.bearing, duration: reducedMotion() ? 0 : 1100, essential: false })
  }, [])
  const followNext = useCallback(() => {
    const now = clock.current.min
    const act = tripsRef.current.map(t => positionOf(t, now)).filter((x): x is Pos => !!x && x.phase === 'jalan')
    const pick = act.find(a => a.trip.id !== follow.current.id) ?? act[0]
    if (pick) startFollow(pick.trip.id)
  }, [startFollow])

  /* ---- buat peta ---- */
  useEffect(() => {
    if (!box.current) return
    setState('loading'); setReady(false); firstFit.current = true
    let map: MLMap
    try {
      map = new maplibregl.Map({
        container: box.current, style: STYLE_URL, attributionControl: { compact: true },
        center: [(KOTA_BOUNDS[0][0] + KOTA_BOUNDS[1][0]) / 2, (KOTA_BOUNDS[0][1] + KOTA_BOUNDS[1][1]) / 2], zoom: 11, pitch: 0, bearing: 0, maxPitch: 78,
        locale: { 'NavigationControl.ZoomIn': 'Perbesar', 'NavigationControl.ZoomOut': 'Perkecil', 'NavigationControl.ResetBearing': 'Seret untuk memutar peta, klik untuk menghadap utara', 'AttributionControl.ToggleAttribution': 'Tampilkan atribusi peta', 'AttributionControl.MapFeedback': 'Umpan balik peta' },
      })
    } catch { setState('error'); return }
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    popup.current = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: 'geo-tip' })
    let loaded = false
    const giveUp = window.setTimeout(() => { if (!loaded) setState('error') }, 25000)
    map.on('error', e => {
      const msg = String((e as unknown as { error?: { message?: string } }).error?.message ?? '')
      if (!loaded && /Failed to fetch|NetworkError|AJAXError|Load failed|404|403|5\d\d/i.test(msg)) setState('error')
    })
    map.on('load', () => {
      const dim = (id: string, paint: 'background-color' | 'fill-color', v: string) => { if (map.getLayer(id)) map.setPaintProperty(id, paint, v) }
      dim('background', 'background-color', '#eef8f1'); dim('park', 'fill-color', '#d4efdd'); dim('water', 'fill-color', '#bfe7dc')
      dim('landuse_residential', 'fill-color', '#e6f4ea'); dim('landcover_wood', 'fill-color', '#cdebd8')
      if (map.getLayer('building')) map.setLayoutProperty('building', 'visibility', 'none')

      map.addSource('dem', { type: 'raster-dem', tiles: DEM_TILES, tileSize: 256, encoding: 'terrarium', maxzoom: 14, attribution: 'Elevasi: Mapzen/AWS Terrain Tiles' })
      map.addLayer({ id: 'hill', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#7fb095', 'hillshade-highlight-color': '#ffffff', 'hillshade-accent-color': '#b6dcc4' } }, 'waterway')
      map.setTerrain({ source: 'dem', exaggeration: 1.5 })

      const firstSymbol = map.getStyle().layers.find(l => l.type === 'symbol')?.id
      map.addLayer({ id: 'bld3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 13.5,
        paint: { 'fill-extrusion-color': '#ffffff', 'fill-extrusion-opacity': 0.88, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] } }, firstSymbol)

      map.addSource('kec', { type: 'geojson', data: KEC_GEOJSON as unknown as FC })
      map.addLayer({ id: 'kec-fill', type: 'fill', source: 'kec', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['get', 'fo'] } }, firstSymbol)
      map.addLayer({ id: 'kec-ext', type: 'fill-extrusion', source: 'kec', paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.86, 'fill-extrusion-vertical-gradient': true } }, firstSymbol)
      map.addLayer({ id: 'kec-line', type: 'line', source: 'kec', paint: { 'line-color': C.deep, 'line-width': ['get', 'lw'], 'line-opacity': 0.8 } }, firstSymbol)

      map.addSource('cov', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'cov-fill', type: 'fill', source: 'cov', paint: { 'fill-color': C.leaf, 'fill-opacity': 0.16 } }, firstSymbol)
      map.addLayer({ id: 'cov-line', type: 'line', source: 'cov', paint: { 'line-color': C.deep, 'line-width': 1.2, 'line-dasharray': [3, 3], 'line-opacity': 0.7 } }, firstSymbol)

      map.addSource('routes', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'routes', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.deep, 'line-opacity': 0.28, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 14, 2.4, 17, 6] } }, firstSymbol)
      map.addSource('route-hi', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'route-hi', type: 'line', source: 'route-hi', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.leaf, 'line-opacity': 0.95, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 14, 5, 17, 10] } }, firstSymbol)

      map.addSource('lf', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: LANDFILL } as unknown as FC })
      map.addLayer({ id: 'lf-fill', type: 'fill', source: 'lf', paint: { 'fill-color': '#d9c9a0', 'fill-opacity': 0.45 } }, firstSymbol)
      map.addLayer({ id: 'lf-line', type: 'line', source: 'lf', paint: { 'line-color': C.alert, 'line-width': 2, 'line-dasharray': [2, 2] } }, firstSymbol)
      map.addSource('pile', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'pile', type: 'fill-extrusion', source: 'pile', paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.92, 'fill-extrusion-vertical-gradient': true } })

      map.addSource('tpa', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'tpa-shell', type: 'fill-extrusion', source: 'tpa', filter: ['==', ['get', 'k'], 'shell'], paint: { 'fill-extrusion-color': '#ffffff', 'fill-extrusion-opacity': 0.35, 'fill-extrusion-height': ['get', 'h'] } })
      map.addLayer({ id: 'tpa-col', type: 'fill-extrusion', source: 'tpa', filter: ['==', ['get', 'k'], 'col'], paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-opacity': 0.95, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-vertical-gradient': true } })

      map.addSource('tps', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'tps-solid', type: 'fill-extrusion', source: 'tps', minzoom: TPS_MIN_ZOOM, filter: ['!=', ['get', 'k'], 'beam'], paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': true } })
      map.addLayer({ id: 'tps-beam', type: 'fill-extrusion', source: 'tps', minzoom: TPS_MIN_ZOOM, filter: ['==', ['get', 'k'], 'beam'], paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.28, 'fill-extrusion-vertical-gradient': false } })

      map.addSource('sens', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'sens-col', type: 'fill-extrusion', source: 'sens', maxzoom: TPS_MIN_ZOOM, paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-opacity': 0.95, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-vertical-gradient': true } })

      map.addSource('trk', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'trk', type: 'fill-extrusion', source: 'trk', paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-opacity': 1, 'fill-extrusion-height': ['get', 'h'] } })

      map.on('click', e => {
        const t = map.queryRenderedFeatures(e.point, { layers: ['trk'] })[0]
        if (t && String(t.properties?.id).startsWith('D')) { const id = String(t.properties?.id); if (follow.current.id === id) stopFollow(); else startFollow(id); return }
        const hit = map.queryRenderedFeatures(e.point, { layers: ['sens-col', 'tps-solid'] })[0]
        if (hit) { cb.current.onSelect(String(hit.properties?.id)); return }
        if (sceneRef.current === 'beban') {
          const k = map.queryRenderedFeatures(e.point, { layers: ['kec-ext', 'kec-fill'] })[0]
          if (k) { const name = String(k.properties?.kec) as Kec; cb.current.onKec?.(cb.current.kec === name ? 'Semua' : name); return }
        }
        cb.current.onSelect(null)
      })
      const tip = (layer: string) => {
        map.on('mousemove', layer, e => {
          const f = e.features?.[0]; const t = f?.properties?.tip; if (!t) return
          map.getCanvas().style.cursor = 'pointer'
          const el = document.createElement('div'); el.textContent = String(t)
          popup.current?.setLngLat(e.lngLat).setDOMContent(el).addTo(map)
        })
        map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; popup.current?.remove() })
      }
      tip('sens-col'); tip('tps-solid'); tip('trk'); tip('kec-ext'); tip('kec-fill')
      map.on('zoom', () => { clock.current.dirty = true })
      const userMove = () => { if (follow.current.id) stopFollow(); if (orbit.current) { orbit.current = false; setOrbitOn(false) } }
      map.on('dragstart', userMove); map.on('rotatestart', userMove); map.on('pitchstart', userMove)

      loaded = true; window.clearTimeout(giveUp)
      const upd = () => setZk(prev => { const k = kForZoom(map.getZoom()); return Math.abs(k - prev) < 0.05 * prev ? prev : k })
      map.on('zoom', upd); upd()
      if (import.meta.env.DEV) (window as unknown as { __map?: MLMap }).__map = map // untuk uji browser
      setState('ready'); setReady(true)
    })
    const mk = markers.current
    return () => { window.clearTimeout(giveUp); popup.current?.remove(); mk.forEach(v => v.m.remove()); mk.clear(); map.remove(); mapRef.current = null }
  }, [attempt, startFollow, stopFollow])

  /* ---- data kecamatan, TPA, sensor, gateway ---- */
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return
    const extrude = scene === 'beban'
    const meta = METRIC_META[metric]
    const vals = p.stats.map(s => s[metric]); const max = Math.max(1, ...vals); const min = Math.min(max, ...vals)
    const feats = KEC_GEOJSON.features.map(f => {
      const k = f.properties.kec as Kec
      const st = p.stats.find(s => s.kec === k)
      const on = p.kec === 'Semua' || p.kec === k
      const v = st ? st[metric] : 0
      const t = max === min ? 1 : (v - min) / (max - min)
      return { ...f, properties: {
        kec: k, h: extrude && st ? v * meta.m * (on ? 1 : 0.35) : 0,
        c: extrude ? shade(0.08 + 0.92 * t) : on ? '#c9ecd6' : '#e3f2e8',
        fo: extrude ? 0.5 : on ? 0.4 : 0.18, lw: p.kec === k ? 3 : 1.2, tip: `${k} · ${nf(v, metric === 'residu' ? 0 : 1)} ${meta.unit}`,
      } }
    })
    ;(map.getSource('kec') as GeoJSONSource).setData(fc(feats))
    map.setLayoutProperty('kec-ext', 'visibility', extrude ? 'visible' : 'none')

    const tp = p.tpa
    const lvl = tp > 495 ? C.crit : tp > KAPASITAS_TPA ? C.alert : tp > 405 ? C.warn : C.ok
    const tpaLL: LngLat = [TPA_POS.lng, TPA_POS.lat]
    ;(map.getSource('tpa') as GeoJSONSource).setData(fc(extrude ? [
      { type: 'Feature', properties: { k: 'shell', h: KAPASITAS_TPA * METRIC_META.timbulan.m, c: '#fff' }, geometry: { type: 'Polygon', coordinates: [circle(tpaLL, 420, 28), circle(tpaLL, 405, 28).reverse()] } },
      poly(circle(tpaLL, 300, 28), { k: 'col', h: tp * METRIC_META.timbulan.m, c: lvl }),
    ] : []))

    const showSens = layers.sensor && scene !== 'beban'
    ;(map.getSource('sens') as GeoJSONSource).setData(fc(showSens ? p.devices.filter(d => d.type === 'LDDS75').map(d => {
      const stale = (p.now - d.lastSeenAt) / 60000 > p.thr.silentH * 60
      const c = stale ? C.mute : d.fill >= p.thr.fill ? C.alert : d.fill >= p.thr.fill * 0.75 ? C.warn : SENS_OK
      const dim = p.kec !== 'Semua' && d.kec !== p.kec
      return poly(circle([d.lng, d.lat], 170, 14), { k: 'col', h: Math.max(30, d.fill * (dim ? 3 : 10)), c: dim ? C.mute : c, id: d.id, tip: `${d.name} · ${Math.round(d.fill)}%` })
    }) : []))
    ;(map.getSource('cov') as GeoJSONSource).setData(fc(layers.gateway && scene !== 'beban' ? GATEWAYS.map(g => poly(circle([g.lng, g.lat], 2600, 48), { id: g.id })) : []))
  }, [ready, scene, layers.sensor, layers.gateway, metric, p.kec, p.stats, p.tpa, p.devices, p.now, p.thr])

  /* ---- miniatur TPS: dibangun ulang saat data atau zoom berubah ---- */
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return
    const show = layers.sensor && scene !== 'beban'
    const feats = show ? p.devices.filter(d => d.type === 'LDDS75').flatMap(d => {
      const stale = (p.now - d.lastSeenAt) / 60000 > p.thr.silentH * 60
      const level = d.fill >= p.thr.fill ? C.alert : d.fill >= p.thr.fill * 0.75 ? C.warn : SENS_OK
      const dim = p.kec !== 'Semua' && d.kec !== p.kec
      return tpsModel(d, zk, level, dim, stale, `${d.name} · ${Math.round(d.fill)}%`)
    }) : []
    ;(map.getSource('tps') as GeoJSONSource).setData(fc(feats))
    // Saat mendekat, gedung 3D OSM disembunyikan: walau transparan, ia tetap menulis depth buffer dan memotong miniatur.
    if (map.getLayer('bld3d')) map.setLayoutProperty('bld3d', 'visibility', zk <= NEAR_K && feats.length ? 'none' : 'visible')
  }, [ready, scene, layers.sensor, p.devices, p.now, p.thr, p.kec, zk])

  /* ---- rute hari ini sesuai filter ---- */
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return
    const bases = Array.from(new Set(trips.map(t => t.base)))
    ;(map.getSource('routes') as GeoJSONSource).setData(fc(bases.filter(b => ROUTES[b]).map(b => ({ type: 'Feature', properties: { b }, geometry: { type: 'LineString', coordinates: ROUTES[b] } }))))
    clock.current.dirty = true
  }, [ready, trips])

  /* ---- visibilitas lapisan dan kamera per adegan ---- */
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return
    const vis = (id: string, on: boolean) => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none')
    const fleet = scene !== 'beban'
    vis('routes', fleet && layers.rute); vis('trk', fleet && (layers.armada || p.tasks.length > 0)); vis('route-hi', fleet)
    vis('lf-fill', fleet); vis('lf-line', fleet); vis('pile', scene === 'tpa' && layers.armada)
    clock.current.dirty = true
  }, [ready, scene, layers.rute, layers.armada, p.tasks.length])

  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return
    if (scene === 'beban') { stopFollow() }
    orbit.current = false; setOrbitOn(false)
    const first = firstFit.current; firstFit.current = false
    const ms = reducedMotion() || first ? 0 : 1800
    if (scene === 'tpa') {
      stopFollow()
      map.easeTo({ center: [(WEIGH[0] + TPA_POS.lng) / 2 + 0.0004, (WEIGH[1] + TPA_POS.lat) / 2], zoom: 15.6, pitch: 66, bearing: 300, padding: { left: 0, top: 0, right: 0, bottom: 60 }, duration: ms })
    } else if (p.kec === 'Semua') fitView({ map, bb: KOTA_BOUNDS, ringkasan: false, flat, ms, pitch: scene === 'operasi' ? 52 : 58, bearing: scene === 'operasi' ? 14 : -22 })
    else { const f = KEC_GEOJSON.features.find(x => x.properties.kec === p.kec); if (f) fitView({ map, bb: bboxOf(f), ringkasan: false, flat, ms, pitch: 56 }) }
  }, [ready, scene, p.kec, flat, stopFollow])

  /* ---- perintah dari halaman lain ---- */
  useEffect(() => {
    const c = p.command; const map = mapRef.current; if (!c || !map || !ready) return
    if (c.type === 'scene' && c.scene) p.onScene(c.scene)
    if (c.type === 'focus-dev' && c.devId) {
      const d = p.devices.find(x => x.id === c.devId)
      if (d) { p.onScene('operasi'); p.onLayers({ ...layersRef.current, sensor: true }); p.onSelect(d.id); const tps = d.type === 'LDDS75'; map.flyTo({ center: [d.lng, d.lat], zoom: tps ? 19.8 : 15, pitch: 62, bearing: tps ? -20 : map.getBearing(), duration: reducedMotion() ? 0 : tps ? 2200 : 1600, essential: false }) }
    }
    if (c.type === 'follow-trip' && c.tripId) {
      const t = tripsRef.current.find(x => x.id === c.tripId)
      if (t) { p.onScene('operasi'); p.onLayers({ ...layersRef.current, armada: true }); setMin(Math.max(CLOCK_START, t.tDepart + (t.tWeigh - t.tDepart) * 0.45)); setPlaying(true); window.setTimeout(() => startFollow(t.id), 60) }
    }
    p.onCommandDone()
  }, [p.command, ready])  // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- satu jam yang menggerakkan segalanya ---- */
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return
    if (!reducedMotion() && !clock.current.playing && clock.current.min === CLOCK_START) setPlaying(true)
    let raf = 0, last = performance.now(), lastUi = 0, lastN = -1
    const tick = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000); last = t
      const c = clock.current
      if (c.playing) {
        c.min += dt * c.speed * SIM_MIN_PER_SEC; c.dirty = true
        if (c.min >= CLOCK_END) { c.min = CLOCK_END; c.playing = false; setUi(u => ({ ...u, playing: false, min: CLOCK_END })) }
      }
      const activeTasks = tasksRef.current.filter(x => !x.done)
      if (sceneRef.current !== 'beban' && (c.dirty || activeTasks.length)) {
        c.dirty = false
        const trs = tripsRef.current, ly = layersRef.current
        const S = Math.min(60, Math.max(1, (14 * (156543 * Math.cos((TPA_POS.lat * Math.PI) / 180)) / Math.pow(2, map.getZoom())) / 7.5))
        const feats: unknown[] = []
        let followPos: Pos | null = null
        if (ly.armada) {
          for (const tr of trs) {
            const pos = positionOf(tr, c.min); if (!pos) continue
            const isF = follow.current.id === tr.id
            if (isF) followPos = pos
            const col = isF ? '#ffffff' : !tr.scanned ? C.warn : pos.phase === 'kembali' ? C.pale : pos.phase === 'timbang' || pos.phase === 'bongkar' ? C.alert : C.deep
            for (const f of truckPolys(pos, S, col, tr.id)) { (f.properties as Record<string, unknown>).tip = `${tr.plate} · ${nf(tr.neto, 1)} t`; feats.push(f) }
          }
        }
        for (const tk of activeTasks) {
          const dev = devsRef.current.find(d => d.id === tk.devId); if (!dev) continue
          const dp = dispatchPos(baseOf(dev.name), tk.t0, Date.now()); if (!dp) continue
          const pos: Pos = { trip: undefined as unknown as Trip, phase: 'jalan', p: dp.p, bearing: dp.bearing, loaded: dp.phase === 'kembali' }
          for (const f of truckPolys(pos, S * 1.15, C.leaf, `T${tk.id}`)) { (f.properties as Record<string, unknown>).tip = `Truk tugas angkut · ${dev.name}`; feats.push(f) }
        }
        ;(map.getSource('trk') as GeoJSONSource).setData(fc(feats))
        if (sceneRef.current === 'tpa') {
          const tn = tonnageAt(trs, c.min)
          if (tn.nWeighed !== lastN) {
            lastN = tn.nWeighed
            const ring = LANDFILL.coordinates[0]
            const cx = ring.reduce((a, q) => a + q[0], 0) / ring.length, cy = ring.reduce((a, q) => a + q[1], 0) / ring.length
            const inner = ring.map(q => [cx + (q[0] - cx) * 0.6, cy + (q[1] - cy) * 0.6] as [number, number])
            ;(map.getSource('pile') as GeoJSONSource).setData(fc(tn.weighed > 0 ? [poly(inner, { c: tn.weighed > KAPASITAS_TPA ? C.alert : C.ok, h: Math.max(2, tn.weighed * PILE_M_PER_TON) })] : []))
          }
        }
        const fid = follow.current.id
        const ft = fid ? trs.find(x => x.id === fid) : null
        ;(map.getSource('route-hi') as GeoJSONSource).setData(fc(ft && ROUTES[ft.base] ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ROUTES[ft.base] } }] : []))
        if (fid && !followPos) stopFollow()
        else if (followPos && t - follow.current.since > 1200) {
          const f = follow.current
          const diff = ((followPos.bearing - f.bearing + 540) % 360) - 180
          f.bearing = (f.bearing + diff * (1 - Math.exp(-dt * 2.5)) + 360) % 360
          map.jumpTo({ center: followPos.p, bearing: f.bearing })
        }
      }
      if (orbit.current) map.setBearing(map.getBearing() + dt * 7)
      if (t - lastUi > 120) { lastUi = t; setUi(u => (u.min === c.min ? u : { ...u, min: c.min })) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ready, setPlaying, stopFollow])

  /* ---- penanda HTML yang bisa difokus keyboard ---- */
  const syncMarker = useCallback((id: string, lngLat: LngLat, cls: string, label: string, aria: string, onClick?: () => void, active = false) => {
    const map = mapRef.current; if (!map) return
    let entry = markers.current.get(id)
    if (!entry) {
      const el = document.createElement('button'); el.type = 'button'
      const m = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(lngLat).addTo(map)
      entry = { m, el }; markers.current.set(id, entry)
    }
    const { el, m } = entry
    m.setLngLat(lngLat)
    el.className = `geo-pin ${cls}${active ? ' is-active' : ''}`
    el.setAttribute('aria-label', aria); el.dataset.label = label
    el.onclick = ev => { ev.stopPropagation(); onClick?.() }
  }, [])

  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return
    const keep = new Set<string>()
    const add = (id: string, ...a: Parameters<typeof syncMarker> extends [string, ...infer R] ? R : never) => { keep.add(id); syncMarker(id, ...a) }
    add('tpa', [TPA_POS.lng, TPA_POS.lat], 'pin-tpa', `TPA Supit Urang · ${nf(p.tpa, 1)} t (${nf((p.tpa / KAPASITAS_TPA) * 100, 0)}%)`, `TPA Supit Urang, tonase masuk ${nf(p.tpa, 1)} ton, kapasitas rancang ${KAPASITAS_TPA} ton`, scene === 'tpa' ? undefined : () => cb.current.onScene('tpa'))
    if (scene !== 'beban') {
      add('wb', WEIGH, 'pin-wb', scene === 'tpa' ? 'Jembatan timbang (posisi asumsi)' : '', 'Jembatan timbang TPA Supit Urang, posisi asumsi')
      if (layers.gateway) GATEWAYS.forEach(g => add(g.id, [g.lng, g.lat], 'pin-gw', g.id, `Gateway ${g.id}, ${g.model}, ${g.name}`))
      if (layers.sensor) p.devices.forEach(d => {
        const stale = (p.now - d.lastSeenAt) / 60000 > p.thr.silentH * 60
        const al = deviceAlerts(d, p.now, p.thr).length > 0
        const full = d.type === 'LDDS75' && d.fill >= p.thr.fill
        const lab = d.type === 'LDDS75' ? (full || p.selected === d.id ? `${d.name.replace('TPS ', '')} ${Math.round(d.fill)}%` : '') : (p.selected === d.id ? d.name : '')
        const cls = d.type === 'LDDS75' ? `pin-dev ${stale ? 'is-stale' : full ? 'is-full' : d.fill >= p.thr.fill * 0.75 ? 'is-mid' : 'is-ok'}${al ? ' has-alert' : ''}${zk <= NEAR_K ? ' is-near' : ''}` : 'pin-fac'
        add(d.id, [d.lng, d.lat], cls, lab, `${d.name}, ${d.type === 'LDDS75' ? `isi ${Math.round(d.fill)} persen` : 'node timbang'}`, () => cb.current.onSelect(cb.current.selected === d.id ? null : d.id), p.selected === d.id)
      })
    }
    markers.current.forEach((v, id) => { if (!keep.has(id)) { v.m.remove(); markers.current.delete(id) } })
  }, [ready, scene, layers.sensor, layers.gateway, p.devices, p.now, p.selected, p.tpa, p.thr, syncMarker, zk])

  /* ---- kamera mengikuti perangkat terpilih ---- */
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready || !p.selected || scene === 'beban') return
    const d = p.devices.find(x => x.id === p.selected)
    if (d) {
      const tps = d.type === 'LDDS75'
      map.flyTo({ center: [d.lng, d.lat], zoom: tps ? 19.8 : Math.max(map.getZoom(), 14.6), pitch: tps ? 62 : 60, bearing: tps ? -20 : map.getBearing(), duration: reducedMotion() ? 0 : tps ? 2200 : 1200, essential: false })
    }
  }, [ready, p.selected])  // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFlat = () => setFlat(f => !f)
  const reset = () => { const m = mapRef.current; if (m) { stopFollow(); fitView({ map: m, bb: KOTA_BOUNDS, ringkasan: false, flat, ms: 900, pitch: scene === 'operasi' ? 52 : 58, bearing: scene === 'operasi' ? 14 : -22 }) } }
  const toggleOrbit = () => { const v = !orbit.current; orbit.current = v; setOrbitOn(v); if (v) stopFollow() }
  const setLayer = (k: keyof Layers) => p.onLayers({ ...layers, [k]: !layers[k] })

  const tn = useMemo(() => tonnageAt(trips, ui.min), [trips, ui.min])
  const ft = followId ? trips.find(t => t.id === followId) : null
  const fpos = ft ? positionOf(ft, ui.min) : null
  const showFleet = scene !== 'beban' && layers.armada

  return (
    <div className="relative h-full min-h-[420px]" style={p.height ? { height: p.height } : undefined}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} role="application" aria-label="Peta 3D Kota Malang: sensor TPS, armada truk, dan TPA Supit Urang" />
      {state === 'loading' && (
        <div className="absolute inset-0 grid place-items-center bg-paper/80" role="status">
          <div className="text-center text-sm text-muted"><span className="geo-spin" aria-hidden /><p className="mt-3">Memuat peta Kota Malang dari OpenStreetMap…</p></div>
        </div>
      )}
      {state === 'error' && (
        <div className="absolute inset-0 grid place-items-center bg-paper p-6" role="alert">
          <div className="max-w-sm text-center text-sm">
            <p className="font-semibold">Peta dasar tidak dapat dimuat.</p>
            <p className="text-muted mt-1">Tile OpenStreetMap atau elevasi tidak terjangkau dari jaringan ini. Daftar tindakan, TPS, dan rit di halaman ini tetap berjalan.</p>
            <button className="mt-3 h-8 px-3 rounded-sm bg-brand text-white text-[13px] font-medium" onClick={() => setAttempt(a => a + 1)}>Muat ulang peta</button>
          </div>
        </div>
      )}

      <div className="absolute top-3 left-3 z-10 geo-card p-2 max-w-[calc(100%-70px)]">
        <div role="radiogroup" aria-label="Adegan peta" className="inline-flex rounded-sm border border-line-strong overflow-hidden bg-surface">
          {([['operasi', 'Operasi'], ['beban', 'Beban kecamatan'], ['tpa', 'Zona TPA']] as [Scene, string][]).map(([v, l], i) => (
            <button key={v} role="radio" aria-checked={scene === v} onClick={() => p.onScene(v)} className={cn('h-8 px-2.5 text-[12.5px] font-medium whitespace-nowrap transition-colors', i > 0 && 'border-l border-line-strong', scene === v ? 'bg-ink text-white' : 'hover:bg-wash')}>{v === 'beban' ? <><span className="sm:hidden">Beban</span><span className="hidden sm:inline">{l}</span></> : l}</button>
          ))}
        </div>
        {scene !== 'beban' ? (
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Lapisan peta">
            {([['sensor', 'Sensor TPS'], ['armada', 'Armada'], ['rute', 'Rute'], ['gateway', 'Gateway']] as [keyof Layers, string][]).map(([k, l]) => (
              <button key={k} aria-pressed={layers[k]} onClick={() => setLayer(k)} className={cn('chip', layers[k] && 'chip-on')}>{l}</button>
            ))}
          </div>
        ) : (
          <div className="mt-2">
            <div role="radiogroup" aria-label="Metrik tinggi blok" className="inline-flex rounded-sm border border-line-strong overflow-hidden bg-surface">
              {(Object.keys(METRIC_META) as Metric[]).map((m, i) => (
                <button key={m} role="radio" aria-checked={metric === m} onClick={() => setMetric(m)} className={cn('h-7 px-2 text-xs font-medium', i > 0 && 'border-l border-line-strong', metric === m ? 'bg-brand text-white' : 'hover:bg-wash')}>{METRIC_META[m].label}</button>
              ))}
            </div>
            <p className="text-[11px] text-faint mt-1.5 leading-snug max-w-[250px]">Tinggi blok = {METRIC_META[metric].label.toLowerCase()} per kecamatan (alokasi simulasi). Klik blok untuk memfilter.</p>
          </div>
        )}
      </div>

      <div className="absolute top-[112px] right-3 flex flex-col gap-2 items-end z-10">
        {scene === 'tpa' && <button className="geo-btn" onClick={toggleOrbit} aria-pressed={orbitOn}>{orbitOn ? 'Hentikan putaran' : 'Putar kamera'}</button>}
        <button className="geo-btn" onClick={toggleFlat} aria-pressed={flat}>{flat ? 'Tampilan 3D' : 'Tampilan datar'}</button>
        <button className="geo-btn" onClick={reset}>Pusat kota</button>
      </div>

      {followId && ft && (
        <div className="absolute top-[118px] left-3 w-[270px] max-w-[calc(100%-130px)] z-10 geo-card p-3 text-[13px] page-in" role="status">
          <div className="flex items-baseline justify-between gap-2"><p className="font-semibold num">{ft.plate}</p><span className="text-xs text-muted">{ft.truckId}</span></div>
          <p className="text-muted text-xs mt-0.5">{fpos ? PHASE_LABEL[fpos.phase] : 'Selesai'}</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
            <dt className="text-muted">Asal</dt><dd>{ft.tpsName}</dd>
            <dt className="text-muted">Muatan</dt><dd className="num">{nf(ft.neto, 2)} t neto</dd>
            <dt className="text-muted">Timbang</dt><dd className="num">{fmtClock(ft.tWeigh)}</dd>
            <dt className="text-muted">Ritasi QR</dt><dd className={ft.scanned ? '' : 'text-warn font-semibold'}>{ft.scanned ? 'Tercatat' : 'Tidak terscan'}</dd>
          </dl>
          <button className="geo-btn mt-2 w-full" onClick={stopFollow}>Berhenti mengikuti</button>
        </div>
      )}

      {showFleet && (
        <div className="absolute left-3 right-3 bottom-9 z-10 geo-card px-3 py-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button className="geo-btn !h-8 min-w-[76px]" onClick={() => { if (!ui.playing && clock.current.min >= CLOCK_END) setMin(CLOCK_START); setPlaying(!ui.playing) }} aria-pressed={ui.playing}>{ui.playing ? 'Jeda' : clock.current.min >= CLOCK_END ? 'Ulangi' : 'Putar'}</button>
            <label className="flex items-center gap-2 flex-1 min-w-[160px]">
              <span className="num text-[15px] font-semibold w-[48px]">{fmtClock(ui.min)}</span>
              <input type="range" className="geo-range flex-1" min={CLOCK_START} max={CLOCK_END} step={1} value={Math.round(ui.min)} aria-label="Jam pemutar rit hari ini" aria-valuetext={`Pukul ${fmtClock(ui.min)}`} onChange={e => setMin(+e.target.value)} />
            </label>
            <div role="radiogroup" aria-label="Kecepatan pemutar" className="inline-flex rounded-sm border border-line-strong overflow-hidden">
              {[0.5, 1, 2, 4].map((v, i) => (
                <button key={v} role="radio" aria-checked={ui.speed === v} onClick={() => setSpeed(v)} className={cn('h-8 px-2 text-xs font-medium', i > 0 && 'border-l border-line-strong', ui.speed === v ? 'bg-ink text-white' : 'hover:bg-wash')}>{v}×</button>
              ))}
            </div>
            <button className="geo-btn !h-8" onClick={followNext}>Ikuti truk</button>
          </div>
          <p className="mt-1.5 text-xs text-muted num">
            <b className="text-ink">{tn.nWeighed}</b> dari {trips.length} rit ditimbang · <b className="text-ink">{nf(tn.weighed, 1)} t</b> ·{' '}
            <span className={tn.weighed > KAPASITAS_TPA ? 'text-alert font-semibold' : ''}>{nf((tn.weighed / KAPASITAS_TPA) * 100, 0)}% dari {KAPASITAS_TPA} t</span>
            <span className="text-faint hidden sm:inline"> · klik truk untuk mengikutinya. Ukuran truk diperbesar agar terlihat.</span>
          </p>
        </div>
      )}
    </div>
  )
}
