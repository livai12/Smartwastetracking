import { useCallback, useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import type { Map as MLMap, Marker, GeoJSONSource } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { KEC_GEOJSON, KOTA_GEOJSON, type LngLat } from '../lib/geo'
import { GATEWAYS, KAPASITAS_TPA, STALE_MIN, TPA_POS, deviceAlerts, type Device, type Kec } from '../lib/data'
import { nf } from '../lib/format'
import { METRIC_META, type Metric, type KecStat } from '../lib/mapmeta'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

maplibregl.setWorkerUrl(workerUrl)

/* Warna literal untuk MapLibre (tidak membaca CSS variable). Sama dengan token di index.css. */
const C = { leaf: '#6fd49a', mid: '#2fae6e', deep: '#0f6b3f', ink: '#12261b', ok: '#178a52', warn: '#b7791f', alert: '#c2410c', crit: '#9f1d1d', mute: '#9db8a6' }
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'
const DEM_TILES = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png']

type FC = { type: 'FeatureCollection'; features: never[] }
interface Props {
  mode: 'ringkasan' | 'telemetri'
  kec: Kec | 'Semua'
  height?: number
  stats?: KecStat[]
  metric?: Metric
  tpa?: number
  devices?: Device[]
  selected?: string | null
  onSelect?: (id: string | null) => void
  now?: number
  coverage?: boolean
}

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
type CamOpts = { map: MLMap; bb: [LngLat, LngLat]; ringkasan: boolean; flat: boolean; ms: number }
/** Hitung pusat dan zoom agar kotak bb memenuhi sekitar 80% area tampak, memperhitungkan miring 3D dan panel kiri. */
function fitView({ map, bb, ringkasan, flat, ms }: CamOpts) {
  const el = map.getContainer(), w = el.clientWidth, h = el.clientHeight
  const padL = ringkasan && w >= 1024 ? 310 : 0
  const availW = Math.max(200, w - padL - 48), availH = Math.max(200, h - 48)
  const lat = (bb[0][1] + bb[1][1]) / 2
  const wM = (bb[1][0] - bb[0][0]) * 111320 * Math.cos((lat * Math.PI) / 180), hM = (bb[1][1] - bb[0][1]) * 110574
  const mpp = Math.max(wM / (0.8 * availW), (hM * (flat ? 1 : 0.62)) / (0.8 * availH)) * 2.1
  const zoom = Math.min(14.5, Math.max(9, Math.log2((156543 * Math.cos((lat * Math.PI) / 180)) / mpp)))
  map.easeTo({ center: [(bb[0][0] + bb[1][0]) / 2, (bb[0][1] + bb[1][1]) / 2], zoom, pitch: flat ? 0 : 58, bearing: flat ? 0 : -22, padding: { left: padL, top: 0, right: 0, bottom: 0 }, duration: ms })
}

function shade(t: number) {
  // t 0..1 → hijau muda ke hijau tua
  const a = [190, 238, 208], b = [20, 120, 72]
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`
}

export default function GeoMap(p: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MLMap | null>(null)
  const markers = useRef<Map<string, { m: Marker; el: HTMLButtonElement }>>(new Map())
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const cb = useRef(p); cb.current = p
  const firstFit = useRef(true)
  const h = p.height ?? 520

  /* ---- buat peta ---- */
  useEffect(() => {
    if (!box.current) return
    setState('loading'); setReady(false); firstFit.current = true
    let map: MLMap
    try {
      map = new maplibregl.Map({
        container: box.current, style: STYLE_URL, attributionControl: { compact: true },
        center: [(KOTA_BOUNDS[0][0] + KOTA_BOUNDS[1][0]) / 2, (KOTA_BOUNDS[0][1] + KOTA_BOUNDS[1][1]) / 2], zoom: 11, pitch: 0, bearing: 0, maxPitch: 75, cooperativeGestures: false,
        locale: { 'NavigationControl.ZoomIn': 'Perbesar', 'NavigationControl.ZoomOut': 'Perkecil', 'NavigationControl.ResetBearing': 'Seret untuk memutar peta, klik untuk menghadap utara', 'AttributionControl.ToggleAttribution': 'Tampilkan atribusi peta', 'AttributionControl.MapFeedback': 'Umpan balik peta' },
      })
    } catch { setState('error'); return }
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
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

      map.addSource('kec', { type: 'geojson', data: KEC_GEOJSON as unknown as unknown as FC })
      map.addLayer({ id: 'kec-fill', type: 'fill', source: 'kec', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['get', 'fo'] } }, firstSymbol)
      map.addLayer({ id: 'kec-ext', type: 'fill-extrusion', source: 'kec', paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.86, 'fill-extrusion-vertical-gradient': true } }, firstSymbol)
      map.addLayer({ id: 'kec-line', type: 'line', source: 'kec', paint: { 'line-color': C.deep, 'line-width': ['get', 'lw'], 'line-opacity': 0.8 } }, firstSymbol)

      map.addSource('cov', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'cov-fill', type: 'fill', source: 'cov', paint: { 'fill-color': C.leaf, 'fill-opacity': 0.16 } }, firstSymbol)
      map.addLayer({ id: 'cov-line', type: 'line', source: 'cov', paint: { 'line-color': C.deep, 'line-width': 1.2, 'line-dasharray': [3, 3], 'line-opacity': 0.7 } }, firstSymbol)

      map.addSource('tpa', { type: 'geojson', data: fc([]) })
      map.addLayer({ id: 'tpa-shell', type: 'fill-extrusion', source: 'tpa', filter: ['==', ['get', 'k'], 'shell'], paint: { 'fill-extrusion-color': '#ffffff', 'fill-extrusion-opacity': 0.35, 'fill-extrusion-height': ['get', 'h'] } })
      map.addLayer({ id: 'tpa-col', type: 'fill-extrusion', source: 'tpa', filter: ['==', ['get', 'k'], 'col'], paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-opacity': 0.95, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-vertical-gradient': true } })

      map.addSource('sens', { type: 'geojson', data: fc([]) })
            map.addLayer({ id: 'sens-col', type: 'fill-extrusion', source: 'sens', filter: ['==', ['get', 'k'], 'col'], paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-opacity': 0.95, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-vertical-gradient': true } })

      map.on('click', e => {
        const hit = map.queryRenderedFeatures(e.point, { layers: ['sens-col'] })[0]
        if (hit) cb.current.onSelect?.(String(hit.properties?.id)); else cb.current.onSelect?.(null)
      })
      map.on('mousemove', 'sens-col', () => { map.getCanvas().style.cursor = 'pointer' })
      map.on('mouseleave', 'sens-col', () => { map.getCanvas().style.cursor = '' })

      loaded = true; window.clearTimeout(giveUp)
      setState('ready'); setReady(true)
    })
    const mk = markers.current
    return () => { window.clearTimeout(giveUp); mk.forEach(v => v.m.remove()); mk.clear(); map.remove(); mapRef.current = null }
  }, [attempt])

  /* ---- data kecamatan, TPA, sensor ---- */
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return
    const ringMode = p.mode === 'ringkasan'
    const metric = p.metric ?? 'timbulan'
    const meta = METRIC_META[metric]
    const vals = (p.stats ?? []).map(s => s[metric]); const max = Math.max(1, ...vals); const min = Math.min(max, ...vals)
    const feats = KEC_GEOJSON.features.map(f => {
      const k = f.properties.kec as Kec
      const st = p.stats?.find(s => s.kec === k)
      const on = p.kec === 'Semua' || p.kec === k
      const v = st ? st[metric] : 0
      const t = max === min ? 1 : (v - min) / (max - min)
      return { ...f, properties: {
        kec: k, h: ringMode && st ? v * meta.m * (on ? 1 : 0.35) : 0,
        c: ringMode ? shade(0.08 + 0.92 * t) : on ? '#c9ecd6' : '#e3f2e8',
        fo: ringMode ? 0.5 : on ? 0.5 : 0.22, lw: p.kec === k ? 3 : 1.2,
      } }
    })
    ;(map.getSource('kec') as GeoJSONSource).setData(fc(feats))
    map.setLayoutProperty('kec-ext', 'visibility', ringMode ? 'visible' : 'none')

    // TPA: cangkang = kapasitas 450 t, kolom = tonase masuk
    const tp = p.tpa ?? 0
    const lvl = tp > 495 ? C.crit : tp > KAPASITAS_TPA ? C.alert : tp > 405 ? C.warn : C.ok
    const tpaLL: LngLat = [TPA_POS.lng, TPA_POS.lat]
    ;(map.getSource('tpa') as GeoJSONSource).setData(fc(ringMode ? [
      { type: 'Feature', properties: { k: 'shell', h: KAPASITAS_TPA * METRIC_META.timbulan.m, c: '#fff' }, geometry: { type: 'Polygon', coordinates: [circle(tpaLL, 420, 28), circle(tpaLL, 405, 28).reverse()] } },
      poly(circle(tpaLL, 300, 28), { k: 'col', h: tp * METRIC_META.timbulan.m, c: lvl }),
    ] : []))

    // sensor
    const devs = (p.devices ?? []).filter(d => d.type === 'LDDS75')
    const now = p.now ?? Date.now()
    ;(map.getSource('sens') as GeoJSONSource).setData(fc(ringMode ? [] : devs.flatMap(d => {
      const stale = (now - d.lastSeenAt) / 60000 > STALE_MIN
      const c = stale ? C.mute : d.fill >= 80 ? C.alert : d.fill >= 60 ? C.warn : C.ok
      const dim = p.kec !== 'Semua' && d.kec !== p.kec
      return [
        poly(circle([d.lng, d.lat], 170, 14), { k: 'col', h: Math.max(30, d.fill * (dim ? 3 : 10)), c: dim ? C.mute : c, id: d.id }),
      ]
    })))
    map.setLayoutProperty('sens-col', 'visibility', ringMode ? 'none' : 'visible')

    // cakupan gateway
    ;(map.getSource('cov') as GeoJSONSource).setData(fc(!ringMode && p.coverage ? GATEWAYS.map(g => poly(circle([g.lng, g.lat], 2600, 48), { id: g.id })) : []))
  }, [ready, p.mode, p.kec, p.stats, p.metric, p.tpa, p.devices, p.now, p.coverage])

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
    const tpa = p.tpa ?? 0
    add('tpa', [TPA_POS.lng, TPA_POS.lat], 'pin-tpa', p.mode === 'ringkasan' ? `TPA Supit Urang · ${nf(tpa, 1)} t (${nf((tpa / KAPASITAS_TPA) * 100, 0)}%)` : 'TPA Supit Urang', `TPA Supit Urang, tonase masuk ${nf(tpa, 1)} ton, kapasitas rancang ${KAPASITAS_TPA} ton`)
    if (p.mode === 'telemetri') {
      GATEWAYS.forEach(g => add(g.id, [g.lng, g.lat], 'pin-gw', g.id, `Gateway ${g.id}, ${g.model}, ${g.name}`))
      const now = p.now ?? Date.now()
      ;(p.devices ?? []).forEach(d => {
        const stale = (now - d.lastSeenAt) / 60000 > STALE_MIN
        const al = deviceAlerts(d, now).length > 0
        const lab = d.type === 'LDDS75' ? (d.fill >= 80 || p.selected === d.id ? `${d.name.replace('TPS ', '')} ${Math.round(d.fill)}%` : '') : (p.selected === d.id ? d.name : '')
        const cls = d.type === 'LDDS75' ? `pin-dev ${stale ? 'is-stale' : d.fill >= 80 ? 'is-full' : d.fill >= 60 ? 'is-mid' : 'is-ok'}${al ? ' has-alert' : ''}` : 'pin-fac'
        add(d.id, [d.lng, d.lat], cls, lab, `${d.name}, ${d.type === 'LDDS75' ? `isi ${Math.round(d.fill)} persen` : 'node timbang'}`, () => cb.current.onSelect?.(p.selected === d.id ? null : d.id), p.selected === d.id)
      })
    }
    markers.current.forEach((v, id) => { if (!keep.has(id)) { v.m.remove(); markers.current.delete(id) } })
  }, [ready, p.mode, p.devices, p.now, p.selected, p.tpa, syncMarker])

  /* ---- kamera mengikuti filter kecamatan dan pilihan perangkat ---- */
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const first = firstFit.current; firstFit.current = false
    const dur = reduce || first ? 0 : 1200
    if (p.mode === 'telemetri' && p.selected) {
      const d = p.devices?.find(x => x.id === p.selected); if (d) { map.flyTo({ center: [d.lng, d.lat], zoom: Math.max(map.getZoom(), 14.2), duration: dur, essential: false }); return }
    }
    const ringkasan = p.mode === 'ringkasan'
    const ms = reduce || first ? 0 : 1600
    if (p.kec === 'Semua') fitView({ map, bb: KOTA_BOUNDS, ringkasan, flat, ms })
    else { const f = KEC_GEOJSON.features.find(x => x.properties.kec === p.kec); if (f) fitView({ map, bb: bboxOf(f), ringkasan, flat, ms }) }
  }, [ready, p.kec, p.selected, p.mode, flat])  // eslint-disable-line react-hooks/exhaustive-deps

  const toggleFlat = () => { setFlat(f => !f) }
  const reset = () => { const m = mapRef.current; if (m) fitView({ map: m, bb: KOTA_BOUNDS, ringkasan: p.mode === 'ringkasan', flat, ms: 900 }) }

  return (
    <div className="relative" style={{ height: h }}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} role="application" aria-label={p.mode === 'ringkasan' ? 'Peta 3D Kota Malang: tinggi blok kecamatan mengikuti nilai metrik terpilih' : 'Peta 3D sebaran sensor, gateway, dan TPA Supit Urang'} />
      {state === 'loading' && (
        <div className="absolute inset-0 grid place-items-center bg-paper/80" role="status">
          <div className="text-center text-sm text-muted"><span className="geo-spin" aria-hidden /><p className="mt-3">Memuat peta Kota Malang dari OpenStreetMap…</p></div>
        </div>
      )}
      {state === 'error' && (
        <div className="absolute inset-0 grid place-items-center bg-paper p-6" role="alert">
          <div className="max-w-sm text-center text-sm">
            <p className="font-semibold">Peta dasar tidak dapat dimuat.</p>
            <p className="text-muted mt-1">Tile OpenStreetMap atau elevasi tidak terjangkau dari jaringan ini. Data, tabel, dan peringatan di halaman ini tetap berjalan.</p>
            <button className="mt-3 h-8 px-3 rounded-sm bg-brand text-white text-[13px] font-medium" onClick={() => setAttempt(a => a + 1)}>Muat ulang peta</button>
          </div>
        </div>
      )}
      <div className="absolute left-3 bottom-8 flex gap-2 z-10">
        <button className="geo-btn" onClick={toggleFlat} aria-pressed={flat}>{flat ? 'Tampilan 3D' : 'Tampilan datar'}</button>
        <button className="geo-btn" onClick={reset}>Pusat kota</button>
      </div>
    </div>
  )
}

