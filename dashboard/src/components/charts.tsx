import { useMemo, useRef, useState } from 'react'
import { nf, fmtDate } from '../lib/format'
import {
  AMBANG_110, AMBANG_90, KAPASITAS_TPA, KECS, KEC_INFO, GATEWAYS, TPA_POS, STALE_MIN, deviceAlerts,
  type Device, type Kec,
} from '../lib/data'

/* ------------------------------ Tren 30 hari ------------------------------ */
export function TrendChart({ values, dates, selected, onSelect }: { values: number[]; dates: Date[]; selected: number; onSelect: (i: number) => void }) {
  const W = 760, H = 300, L = 46, R = 112, T = 14, B = 30
  const lo = 380, hi = 540
  const x = (i: number) => L + (i / (values.length - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const [hover, setHover] = useState<number | null>(null)
  const ref = useRef<SVGSVGElement>(null)
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `${path} L${x(values.length - 1)},${H - B} L${x(0)},${H - B} Z`
  const active = hover ?? selected
  const onMove = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    setHover(Math.max(0, Math.min(values.length - 1, Math.round(((px - L) / (W - L - R)) * (values.length - 1)))))
  }
  const lines = [
    { v: AMBANG_110, c: 'var(--color-crit)', d: '2 3', t: '110% · 495' },
    { v: KAPASITAS_TPA, c: 'var(--color-alert)', d: '', t: 'Kapasitas · 450' },
    { v: AMBANG_90, c: 'var(--color-warn)', d: '5 4', t: 'Siaga 90% · 405' },
  ]
  return (
    <div tabIndex={0} role="group" aria-label="Grafik tren 30 hari (geser untuk melihat seluruhnya)" className="overflow-x-auto"><svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px] h-auto select-none" role="img"
      aria-label="Grafik tonase harian masuk TPA Supit Urang selama 30 hari terhadap ambang kapasitas 450 ton per hari"
      onMouseMove={onMove} onMouseLeave={() => setHover(null)} onClick={() => hover != null && onSelect(hover)}>
      {[400, 440, 480, 520].map(g => (
        <g key={g}>
          <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="var(--color-line)" />
          <text x={L - 8} y={y(g) + 4} textAnchor="end" className="num" fontSize="11" fill="var(--color-faint)">{g}</text>
        </g>
      ))}
      <rect x={L} y={T} width={W - L - R} height={y(KAPASITAS_TPA) - T} fill="var(--color-alert)" opacity="0.045" />
      {lines.map(l => (
        <g key={l.v}>
          <line x1={L} x2={W - R} y1={y(l.v)} y2={y(l.v)} stroke={l.c} strokeWidth="1.25" strokeDasharray={l.d} />
          <text x={W - R + 6} y={y(l.v) + 4} fontSize="11" fill={l.c} fontWeight="500">{l.t}</text>
        </g>
      ))}
      <path d={area} fill="var(--color-brand)" opacity="0.07" />
      <path d={path} fill="none" stroke="var(--color-brand)" strokeWidth="2" strokeLinejoin="round" />
      {values.map((v, i) => v > KAPASITAS_TPA && (
        <circle key={i} cx={x(i)} cy={y(v)} r={v >= AMBANG_110 ? 3.5 : 2.5} fill={v >= AMBANG_110 ? 'var(--color-crit)' : 'var(--color-alert)'} />
      ))}
      {dates.map((d, i) => (i % 5 === 0 || i === dates.length - 1) && (
        <text key={i} x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="var(--color-faint)">{fmtDate(d)}</text>
      ))}
      <line x1={x(selected)} x2={x(selected)} y1={T} y2={H - B} stroke="var(--color-ink)" strokeWidth="1" opacity="0.5" />
      <circle cx={x(selected)} cy={y(values[selected])} r="5" fill="#fff" stroke="var(--color-ink)" strokeWidth="2" />
      {hover != null && hover !== selected && (
        <circle cx={x(hover)} cy={y(values[hover])} r="4" fill="var(--color-ink)" />
      )}
      {(() => {
        const tx = Math.min(Math.max(x(active), L + 62), W - R - 62)
        return (
          <g transform={`translate(${tx},${T + 4})`} pointerEvents="none">
            <rect x="-62" y="0" width="124" height="38" rx="3" fill="#fff" stroke="var(--color-line-strong)" />
            <text x="0" y="15" textAnchor="middle" fontSize="11" fill="var(--color-muted)">{fmtDate(dates[active], true).split(',')[1]?.trim() ?? ''}</text>
            <text x="0" y="31" textAnchor="middle" fontSize="13" fontWeight="600" className="num">{nf(values[active], 1)} ton</text>
          </g>
        )
      })()}
    </svg></div>
  )
}

/* ----------------------------- Neraca massa ----------------------------- */
interface MbProps {
  kecs: { kec: Kec; timbulan: number; hulu: number }[]
  tpa: number
  hulu: number
  highlight: Kec | 'Semua'
}
export function MassBalance({ kecs, tpa, hulu, highlight }: MbProps) {
  const W = 900, H = 400, top = 34, nodeW = 14
  const total = kecs.reduce((a, k) => a + k.timbulan, 0)
  const tpsTotal = total - hulu
  const flowTpa = Math.min(tpa, tpsTotal)
  const selisih = Math.max(0, tpsTotal - tpa)
  const gap = 12
  const scale = (H - top - 8 - 4 * gap) / total
  const cx = [170, 420, 700]
  const [hot, setHot] = useState<string | null>(null)

  const layout = useMemo(() => {
    let y = top
    const c0 = kecs.map(k => { const h = k.timbulan * scale; const n = { ...k, y, h, outY: y }; y += h + gap; return n })
    // kolom 1: TPS (atas) dan Hulu (bawah)
    const tpsH = tpsTotal * scale, huluH = hulu * scale
    const tps = { y: top, h: tpsH, inY: top }
    const hl = { y: top + tpsH + 44, h: huluH, inY: top + tpsH + 44 }
    // kolom 2
    const tpaH = Math.max(tpa * scale, 2), selH = Math.max(selisih * scale, selisih > 0 ? 3 : 0)
    const tpaN = { y: top, h: tpaH, inY: top }
    const selN = { y: top + tpaH + 44, h: selH, inY: top + tpaH + 44 }
    return { c0, tps, hl, tpaN, selN }
  }, [kecs, tpsTotal, hulu, tpa, selisih, scale])

  const ribbon = (x1: number, y1: number, x2: number, y2: number, h: number) => {
    const xm = (x1 + x2) / 2
    return `M${x1},${y1} C${xm},${y1} ${xm},${y2} ${x2},${y2} L${x2},${y2 + h} C${xm},${y2 + h} ${xm},${y1 + h} ${x1},${y1 + h} Z`
  }
  const dim = (k: Kec) => highlight !== 'Semua' && highlight !== k
  const tpaTone = tpa > KAPASITAS_TPA ? 'var(--color-alert)' : 'var(--color-ok)'

  let toTps = layout.tps.inY, toHul = layout.hl.inY
  const flows = layout.c0.map(k => {
    const hh = k.hulu * scale, th = (k.timbulan - k.hulu) * scale
    const f = {
      k, a: ribbon(cx[0] + nodeW, k.y, cx[1], toTps, th), ay: toTps, th,
      b: ribbon(cx[0] + nodeW, k.y + th, cx[1], toHul, hh), hh,
    }
    toTps += th; toHul += hh
    return f
  })

  return (
    <div tabIndex={0} role="group" aria-label="Diagram neraca massa (geser untuk melihat seluruhnya)" className="overflow-x-auto"><svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px] h-auto" role="img"
      aria-label={`Diagram neraca massa: timbulan ${nf(total, 2)} ton per hari, reduksi hulu ${nf(hulu, 1)} ton, masuk TPA ${nf(tpa, 1)} ton, selisih ${nf(selisih, 1)} ton`}>
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="var(--color-warn-soft)" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-warn)" strokeWidth="2" />
        </pattern>
      </defs>
      {['Sumber · 5 kecamatan', 'Penyaringan aliran', 'Muara akhir'].map((t, i) => (
        <text key={t} x={i === 0 ? 8 : cx[i]} y={16} textAnchor="start" className="eyebrow" fontSize="12" fill="var(--color-faint)" fontWeight="500">{t}</text>
      ))}
      {flows.map(f => (
        <g key={f.k.kec} opacity={dim(f.k.kec) ? 0.12 : 1} onMouseEnter={() => setHot(f.k.kec)} onMouseLeave={() => setHot(null)}>
          <path d={f.a} fill="#71717a" opacity={hot === f.k.kec ? 0.5 : 0.28}><title>{`${f.k.kec} → 74 TPS: ${nf(f.k.timbulan - f.k.hulu, 1)} ton`}</title></path>
          <path d={f.b} fill="var(--color-brand)" opacity={hot === f.k.kec ? 0.8 : 0.55}><title>{`${f.k.kec} → pengolahan hulu: ${nf(f.k.hulu, 1)} ton`}</title></path>
        </g>
      ))}
      {/* TPS → TPA / Selisih */}
      <path d={ribbon(cx[1] + nodeW, layout.tps.y, cx[2], layout.tpaN.y, flowTpa * scale)} fill={tpaTone} opacity="0.4"><title>{`74 TPS → TPA Supit Urang: ${nf(flowTpa, 1)} ton`}</title></path>
      {selisih > 0 && (
        <path d={ribbon(cx[1] + nodeW, layout.tps.y + flowTpa * scale, cx[2], layout.selN.y, selisih * scale)} fill="url(#hatch)" opacity="0.95"><title>{`Selisih tak terlacak: ${nf(selisih, 1)} ton`}</title></path>
      )}
      {/* node kolom 0 */}
      {layout.c0.map(k => (
        <g key={k.kec} opacity={dim(k.kec) ? 0.35 : 1}>
          <rect x={cx[0]} y={k.y} width={nodeW} height={k.h} fill="var(--color-ink)" />
          <text x={cx[0] - 8} y={k.y + k.h / 2 - 1} textAnchor="end" fontSize="12.5" fontWeight="600">{k.kec}</text>
          <text x={cx[0] - 8} y={k.y + k.h / 2 + 13} textAnchor="end" fontSize="11.5" fill="var(--color-muted)" className="num">{nf(k.timbulan, 1)} t</text>
        </g>
      ))}
      {/* node kolom 1 */}
      <rect x={cx[1]} y={layout.tps.y} width={nodeW} height={layout.tps.h} fill="var(--color-ink)" />
      <rect x={cx[1]} y={layout.hl.y} width={nodeW} height={layout.hl.h} fill="var(--color-brand)" />
      <g fontSize="12.5">
        <text x={cx[1] + nodeW + 10} y={layout.tps.y + 16} fontWeight="600">74 TPS</text>
        <text x={cx[1] + nodeW + 10} y={layout.tps.y + 31} fontSize="11.5" fill="var(--color-muted)" className="num">{nf(tpsTotal, 1)} t · 43 truk</text>
        <text x={cx[1] + nodeW + 10} y={layout.hl.y + layout.hl.h / 2 - 8} fontWeight="600" fill="var(--color-brand)">Pengolahan hulu</text>
        <text x={cx[1] + nodeW + 10} y={layout.hl.y + layout.hl.h / 2 + 7} fontSize="11.5" fill="var(--color-muted)" className="num">{nf(hulu, 1)} t · TPS3R, PDU, BS</text>
      </g>
      {/* node kolom 2 */}
      <rect x={cx[2]} y={layout.tpaN.y} width={nodeW} height={layout.tpaN.h} fill={tpaTone} />
      <text x={cx[2] + nodeW + 10} y={layout.tpaN.y + 18} fontSize="13" fontWeight="600">TPA Supit Urang</text>
      <text x={cx[2] + nodeW + 10} y={layout.tpaN.y + 34} fontSize="12" className="num" fill="var(--color-muted)">{nf(tpa, 1)} t · {nf((tpa / KAPASITAS_TPA) * 100, 0)}% kapasitas</text>
      <rect x={cx[2]} y={layout.selN.y} width={nodeW} height={layout.selN.h} fill="url(#hatch)" stroke="var(--color-warn)" strokeWidth="1" />
      <text x={cx[2] + nodeW + 10} y={layout.selN.y + 8} fontSize="13" fontWeight="600" fill="var(--color-warn)">Selisih tak terlacak</text>
      <text x={cx[2] + nodeW + 10} y={layout.selN.y + 24} fontSize="12" className="num" fill="var(--color-muted)">{nf(selisih, 1)} t · tak tercatat di hulu/TPA</text>
    </svg></div>
  )
}

/* ------------------------------ Peta kecamatan ------------------------------ */
export function KecMap({ devices, kec, selected, onSelect, now, coverage }: {
  devices: Device[]; kec: Kec | 'Semua'; selected: string | null; onSelect: (id: string | null) => void; now: number; coverage: boolean
}) {
  const sel = devices.find(d => d.id === selected)
  const col = (d: Device) => {
    const age = (now - d.lastSeenAt) / 60000
    if (age > STALE_MIN) return { f: '#fff', s: 'var(--color-faint)' }
    if (d.type === 'LCC01-LB') return { f: 'var(--color-brand)', s: 'var(--color-brand)' }
    if (d.fill >= 80) return { f: 'var(--color-alert)', s: 'var(--color-alert)' }
    if (d.fill >= 60) return { f: 'var(--color-warn)', s: 'var(--color-warn)' }
    return { f: 'var(--color-ok)', s: 'var(--color-ok)' }
  }
  return (
    <svg viewBox="0 0 600 510" className="w-full h-auto" role="group" aria-label="Peta skematik Kota Malang dengan titik sensor, gateway, dan TPA Supit Urang">
      <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="var(--color-line)" strokeWidth="0.5" /></pattern>
      </defs>
      <rect width="600" height="510" fill="url(#grid)" opacity="0.7" />
      {KECS.map(k => {
        const on = kec === 'Semua' || kec === k
        const info = KEC_INFO[k]
        return (
          <g key={k} opacity={on ? 1 : 0.4}>
            <polygon points={info.poly} fill={kec === k ? 'var(--color-brand-soft)' : '#fff'} stroke="var(--color-line-strong)" strokeWidth="1.5" strokeLinejoin="round" />
            <text x={info.label[0]} y={info.label[1]} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-ink)" style={{ letterSpacing: '0.04em' }}>{k.toUpperCase()}</text>
            <text x={info.label[0]} y={info.label[1] + 14} textAnchor="middle" fontSize="10.5" fill="var(--color-faint)" className="num">{info.density ? `${nf(info.density)} jiwa/km²` : 'kepadatan: belum dicatat'}</text>
          </g>
        )
      })}
      {coverage && GATEWAYS.map(g => (
        <circle key={g.id} cx={g.x} cy={g.y} r="120" fill="var(--color-brand)" opacity="0.04" stroke="var(--color-brand)" strokeDasharray="4 4" strokeWidth="1" />
      ))}
      {sel && (() => {
        const g = GATEWAYS.find(x => x.id === sel.gw)!
        return <line x1={sel.x} y1={sel.y} x2={g.x} y2={g.y} stroke="var(--color-ink)" strokeDasharray="3 3" strokeWidth="1" />
      })()}
      {/* TPA */}
      <g transform={`translate(${TPA_POS.x},${TPA_POS.y})`}>
        <path d="M0,-11 L11,9 L-11,9 Z" fill="var(--color-ink)" />
        <text x="16" y="-2" fontSize="11.5" fontWeight="600">TPA Supit Urang</text>
        <text x="16" y="11" fontSize="10.5" fill="var(--color-faint)">Kel. Mulyorejo · jembatan timbang</text>
      </g>
      {GATEWAYS.map(g => (
        <g key={g.id} transform={`translate(${g.x},${g.y})`}>
          <rect x="-9" y="-9" width="18" height="18" fill="none" stroke="var(--color-brand)" strokeWidth="1.5" className="pulse-ring" />
          <rect x="-7" y="-7" width="14" height="14" fill="var(--color-brand)" />
          <text x="0" y="-13" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="var(--color-brand)">{g.id}</text>
        </g>
      ))}
      {devices.map(d => {
        const c = col(d)
        const dim = kec !== 'Semua' && d.kec !== kec
        const al = deviceAlerts(d, now).length > 0
        return (
          <g key={d.id} transform={`translate(${d.x},${d.y})`} opacity={dim ? 0.25 : 1} style={{ cursor: 'pointer' }}
            onClick={e => { e.stopPropagation(); onSelect(selected === d.id ? null : d.id) }} role="button" tabIndex={0}
            aria-label={`${d.name}, ${d.type === 'LDDS75' ? `isi ${Math.round(d.fill)} persen` : 'node timbang'}`}
            onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onSelect(selected === d.id ? null : d.id)}>
            {selected === d.id && <circle r="13" fill="none" stroke="var(--color-ink)" strokeWidth="1.5" />}
            {d.type === 'LDDS75'
              ? <circle r="7" fill={c.f} stroke={c.s} strokeWidth="2" />
              : <rect x="-6.5" y="-6.5" width="13" height="13" transform="rotate(45)" fill={c.f} stroke={c.s} strokeWidth="2" />}
            {al && <circle cx="8" cy="-8" r="4" fill="var(--color-crit)" stroke="#fff" strokeWidth="1.5" />}
            {d.type === 'LDDS75' && (selected === d.id || d.fill >= 80) && (
              <text x="11" y="4" fontSize="10.5" fontWeight="600" className="num" paintOrder="stroke" stroke="#fff" strokeWidth="3">{Math.round(d.fill)}%</text>
            )}
          </g>
        )
      })}
      <g transform="translate(14,484)" fontSize="10.5" fill="var(--color-faint)">
        <text>Peta skematik, bukan skala geografis. Posisi titik pilot adalah asumsi (Bab 4.2.1).</text>
      </g>
    </svg>
  )
}
