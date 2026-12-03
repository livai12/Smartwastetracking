import { useMemo, useRef, useState } from 'react'
import { nf, fmtDate } from '../lib/format'
import { AMBANG_110, AMBANG_90, KAPASITAS_TPA, type Kec } from '../lib/data'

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
    <div tabIndex={0} role="group" aria-label="Grafik tren 30 hari (geser untuk melihat seluruhnya)" className="overflow-x-auto"><svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[700px] h-auto select-none" role="img"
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
    <div tabIndex={0} role="group" aria-label="Diagram neraca massa (geser untuk melihat seluruhnya)" className="overflow-x-auto"><svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[860px] h-auto" role="img"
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
