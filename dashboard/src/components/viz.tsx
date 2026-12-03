import { useEffect, useId, useState, type ReactNode } from 'react'
import { AnimatedNumber, cn } from './ui'
import { AMBANG_110, AMBANG_90, KAPASITAS_TPA } from '../lib/data'
import { nf, fmtDate } from '../lib/format'

/** true setelah mount, supaya transisi CSS berjalan dari keadaan awal. */
export function useMounted(delay = 30) {
  const [m, setM] = useState(false)
  useEffect(() => { const t = setTimeout(() => setM(true), delay); return () => clearTimeout(t) }, [delay])
  return m
}

export const toneOf = (ton: number) => (ton >= AMBANG_110 ? 'crit' : ton > KAPASITAS_TPA ? 'alert' : ton >= AMBANG_90 ? 'warn' : 'ok') as 'crit' | 'alert' | 'warn' | 'ok'
export const TONE_VAR = { ok: 'var(--color-ok)', warn: 'var(--color-warn)', alert: 'var(--color-alert)', crit: 'var(--color-crit)' } as const

/* ---------------------------------- Ikon ---------------------------------- */
const I = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>{d}</svg>
)
export const ICONS = {
  kendali: I(<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" /><path d="M12 3.5V6M12 18v2.5M3.5 12H6M18 12h2.5" /></>),
  tps: I(<><path d="M6 8h12l-1.2 11a1.5 1.5 0 0 1-1.5 1.3H8.7A1.5 1.5 0 0 1 7.2 19L6 8Z" /><path d="M4.5 8h15M9.5 4.5h5l.6 3.5H8.9l.6-3.5Z" /><path d="M9.5 13v4M14.5 13v4" /></>),
  rit: I(<><path d="M2.8 7.5h10.4v8.7H2.8z" /><path d="M13.2 10.2h4.3l3.2 3v3H13.2z" /><circle cx="7" cy="17.5" r="1.9" fill="var(--color-surface)" /><circle cx="17" cy="17.5" r="1.9" fill="var(--color-surface)" /></>),
  laporan: I(<><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></>),
  aturan: I(<><path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2.2" /><circle cx="9" cy="16" r="2.2" /></>),
  petugas: I(<><rect x="7" y="2.8" width="10" height="18.4" rx="2.4" /><path d="M10.5 18.2h3M9.5 8.5l2 2 3.5-3.8" /></>),
  warga: I(<><path d="M5 19c0-8 5-13.5 14.5-14.5C19 14 13 19 5 19Z" /><path d="M5 19c2.5-4 5-6.5 8-8.5" /></>),
  lonceng: I(<><path d="M6 17.5h12l-1.5-2.2V10.5a4.5 4.5 0 0 0-9 0v4.8L6 17.5Z" /><path d="M10 20.2h4" /></>),
}

/* ---------------------------- Gauge beban TPA ---------------------------- */
const POLAR = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)]
const ARC = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = POLAR(cx, cy, r, a0), [x1, y1] = POLAR(cx, cy, r, a1)
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}
export function LoadGauge({ ton }: { ton: number }) {
  const mounted = useMounted(120)
  const max = 560, a0 = 140, sweep = 260, cx = 110, cy = 112, r = 86
  const f = (v: number) => a0 + (v / max) * sweep
  const tone = toneOf(ton)
  const pct = Math.min(1, ton / max)
  const [kx, ky] = POLAR(cx, cy, r, f(Math.min(ton, max)))
  const zones: [number, number, string][] = [[0, AMBANG_90, 'var(--color-leaf)'], [AMBANG_90, KAPASITAS_TPA, '#e3b341'], [KAPASITAS_TPA, AMBANG_110, '#e8794a'], [AMBANG_110, max, 'var(--color-crit)']]
  return (
    <div className="relative w-full max-w-[250px] mx-auto">
      <svg viewBox="-14 0 248 178" className="w-full h-auto" role="img" aria-label={`Beban TPA ${nf((ton / KAPASITAS_TPA) * 100, 0)} persen dari kapasitas rancang ${KAPASITAS_TPA} ton per hari`}>
        {zones.map(([a, b, c]) => <path key={a} d={ARC(cx, cy, r + 11, f(a) + 0.8, f(b) - 0.8)} stroke={c} strokeWidth="4" fill="none" opacity="0.9" />)}
        <path d={ARC(cx, cy, r, a0, a0 + sweep)} stroke="var(--color-wash)" strokeWidth="14" fill="none" strokeLinecap="round" />
        <path d={ARC(cx, cy, r, a0, a0 + sweep)} pathLength={100} stroke={TONE_VAR[tone]} strokeWidth="14" fill="none" strokeLinecap="round"
          strokeDasharray={`${mounted ? pct * 100 : 0} 100`} style={{ transition: 'stroke-dasharray 1.4s cubic-bezier(.2,.8,.2,1), stroke .4s' }} />
        <g style={{ opacity: mounted ? 1 : 0, transition: 'opacity .3s 1.1s' }}>
          <circle cx={kx} cy={ky} r="9" fill="#fff" stroke={TONE_VAR[tone]} strokeWidth="3.5" />
        </g>
        {[AMBANG_90, KAPASITAS_TPA, AMBANG_110].map(v => { const [x, y] = POLAR(cx, cy, r + 24, f(v)); return <text key={v} x={x} y={y + 3} textAnchor="middle" fontSize="9.5" fill="var(--color-faint)" className="num">{v}</text> })}
      </svg>
      <div className="absolute inset-x-0 top-[44%] text-center pointer-events-none">
        <p className="serif num text-[40px] leading-none font-medium"><AnimatedNumber value={(ton / KAPASITAS_TPA) * 100} decimals={0} />%</p>
        <p className="text-xs text-muted mt-1 num">{nf(ton, 1)} t dari {KAPASITAS_TPA} t</p>
      </div>
    </div>
  )
}

/* -------------------------------- Sparkline -------------------------------- */
export function Sparkline({ values, tone = 'var(--color-brand)', h = 34, w = 120 }: { values: number[]; tone?: string; h?: number; w?: number }) {
  const mounted = useMounted(150)
  const lo = Math.min(...values), hi = Math.max(...values), sp = hi - lo || 1
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 4) + 2, h - 3 - ((v - lo) / sp) * (h - 8)])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  const gid = useId().replace(/:/g, '')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden className="overflow-visible">
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={tone} stopOpacity=".25" /><stop offset="1" stopColor={tone} stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L${w - 2} ${h} L2 ${h}Z`} fill={`url(#${gid})`} style={{ opacity: mounted ? 1 : 0, transition: 'opacity .8s .5s' }} />
      <path d={d} pathLength={1} fill="none" stroke={tone} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1" strokeDashoffset={mounted ? 0 : 1} style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.3,.7,.2,1)' }} />
      <circle cx={last[0]} cy={last[1]} r="3" fill="#fff" stroke={tone} strokeWidth="2" style={{ opacity: mounted ? 1 : 0, transition: 'opacity .3s 1s' }} />
    </svg>
  )
}

/* ------------------------------- Tangki TPS ------------------------------- */
export function Tank({ fill, tone, threshold = 80, stale }: { fill: number; tone: 'ok' | 'warn' | 'alert' | 'mute'; threshold?: number; stale?: boolean }) {
  const mounted = useMounted(100)
  const id = useId().replace(/:/g, '')
  const H = 84, W = 56, top = 6, bot = top + H
  const y = bot - (mounted ? (Math.min(100, fill) / 100) * H : 0)
  const col = { ok: '#3fbf7f', warn: '#e3b341', alert: '#e8794a', mute: '#b9cdc0' }[tone]
  return (
    <svg viewBox={`0 0 ${W + 12} ${H + 12}`} width="68" height="96" role="img" aria-label={`Keterisian ${Math.round(fill)} persen${stale ? ', tanpa data' : ''}`}>
      <defs><clipPath id={id}><path d={`M6 ${top} h${W} l-4 ${H} a3 3 0 0 1 -3 2.6 H13 a3 3 0 0 1 -3 -2.6 Z`} /></clipPath></defs>
      <path d={`M6 ${top} h${W} l-4 ${H} a3 3 0 0 1 -3 2.6 H13 a3 3 0 0 1 -3 -2.6 Z`} fill="var(--color-wash)" />
      <g clipPath={`url(#${id})`}>
        <g style={{ transform: `translateY(${y}px)`, transition: 'transform 1.3s cubic-bezier(.2,.8,.2,1)' }}>
          <g className={stale ? '' : 'wave'}>
            <path d={`M-60 6 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V120 H-60Z`} fill={col} opacity=".55" />
          </g>
          <g className={stale ? '' : 'wave wave-2'}>
            <path d={`M-60 8 q15 -8 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V120 H-60Z`} fill={col} />
          </g>
        </g>
      </g>
      <path d={`M6 ${top} h${W} l-4 ${H} a3 3 0 0 1 -3 2.6 H13 a3 3 0 0 1 -3 -2.6 Z`} fill="none" stroke="var(--color-ink)" strokeWidth="1.6" strokeLinejoin="round" />
      <path d={`M3 ${top} h${W + 6}`} stroke="var(--color-ink)" strokeWidth="2.4" strokeLinecap="round" />
      <path d={`M${8 - (threshold / 100) * 0} ${bot - (threshold / 100) * H} h${W - 2}`} stroke="var(--color-ink)" strokeWidth="1" strokeDasharray="3 3" opacity=".55" />
    </svg>
  )
}

/* ---------------------- Batang 30 hari beban TPA ---------------------- */
export function DayBars({ values, dates, selected, onSelect }: { values: number[]; dates: Date[]; selected: number; onSelect: (i: number) => void }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 760, H = 230, L = 38, R = 8, T = 16, B = 30
  const lo = 0, hi = 560
  const bw = (W - L - R) / values.length
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const act = hover ?? selected
  const key = (e: React.KeyboardEvent) => {
    const k = e.key
    if (k === 'ArrowLeft') onSelect(Math.max(0, selected - 1)); else if (k === 'ArrowRight') onSelect(Math.min(values.length - 1, selected + 1))
    else if (k === 'Home') onSelect(0); else if (k === 'End') onSelect(values.length - 1); else return
    e.preventDefault()
  }
  return (
    <div tabIndex={0} role="slider" aria-label="Pilih tanggal pada grafik beban TPA 30 hari" aria-valuemin={0} aria-valuemax={values.length - 1} aria-valuenow={selected}
      aria-valuetext={`${fmtDate(dates[selected], true)}, ${nf(values[selected], 1)} ton`} onKeyDown={key} className="rounded-sm">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto min-w-[560px] select-none" aria-hidden>
        {[0, 150, 300, 450].map(t => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--color-line)" /><text x={L - 6} y={y(t) + 3.5} textAnchor="end" fontSize="10.5" fill="var(--color-faint)" className="num">{t}</text></g>)}
        {values.map((v, i) => {
          const t = toneOf(v); const x = L + i * bw + bw * 0.14; const w = bw * 0.72
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => onSelect(i)} style={{ cursor: 'pointer' }}>
              <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
              <rect x={x} y={y(v)} width={w} height={H - B - y(v)} rx="2.5" fill={TONE_VAR[t]} opacity={act === i ? 1 : 0.78} className="bar-grow" style={{ animationDelay: `${i * 22}ms` }} />
              {selected === i && <rect x={x - 2} y={y(v) - 3} width={w + 4} height={H - B - y(v) + 3} rx="4" fill="none" stroke="var(--color-ink)" strokeWidth="1.6" />}
            </g>
          )
        })}
        <line x1={L} x2={W - R} y1={y(KAPASITAS_TPA)} y2={y(KAPASITAS_TPA)} stroke="var(--color-ink)" strokeWidth="1.4" strokeDasharray="5 4" />
        <text x={W - R} y={y(KAPASITAS_TPA) - 5} textAnchor="end" fontSize="11" fontWeight="600" fill="var(--color-ink)" paintOrder="stroke" stroke="#fff" strokeWidth="3">Kapasitas rancang 450 t</text>
        {[0, 6, 12, 18, 24, 29].map(i => <text key={i} x={L + i * bw + bw / 2} y={H - 10} textAnchor="middle" fontSize="10.5" fill="var(--color-faint)">{fmtDate(dates[i])}</text>)}
        {(() => {
          const x = Math.min(Math.max(L + act * bw + bw / 2, L + 70), W - R - 70)
          return (
            <g transform={`translate(${x},${T - 6})`} style={{ pointerEvents: 'none' }}>
              <rect x="-68" y="-14" width="136" height="30" rx="4" fill="var(--color-ink)" />
              <text textAnchor="middle" y="5" fontSize="11.5" fill="#fff" className="num">{fmtDate(dates[act])} · {nf(values[act], 1)} t</text>
            </g>
          )
        })()}
      </svg>
    </div>
  )
}

/* ------------------------------ Bar neraca massa ------------------------------ */
export function BalanceBar({ timbulan, hulu, tpa, selisih, compact }: { timbulan: number; hulu: number; tpa: number; selisih: number; compact?: boolean }) {
  const mounted = useMounted(100)
  const seg = [
    { k: 'hulu', label: 'Dikurangi di hulu', v: hulu, color: 'var(--color-leaf)', text: 'TPS3R, PDU, bank sampah' },
    { k: 'tpa', label: 'Masuk TPA', v: tpa, color: 'var(--color-alert)', text: 'tercatat di jembatan timbang' },
    { k: 'sel', label: 'Belum terlacak', v: Math.max(0, selisih), color: 'var(--color-warn)', text: 'selisih hasil perhitungan', hatch: true },
  ]
  return (
    <div>
      <div className="flex h-9 rounded-sm overflow-hidden bg-wash" role="img" aria-label={`Dari ${nf(timbulan, 1)} ton timbulan: ${nf(hulu, 1)} ton dikurangi di hulu, ${nf(tpa, 1)} ton masuk TPA, ${nf(Math.max(0, selisih), 1)} ton belum terlacak`}>
        {seg.map((s, i) => (
          <div key={s.k} className={cn('h-full', s.hatch && 'pita-selisih')} style={{ width: mounted ? `${(s.v / timbulan) * 100}%` : 0, background: s.hatch ? undefined : s.color, transition: `width 1.2s ${i * 0.15}s cubic-bezier(.2,.8,.2,1)` }} />
        ))}
      </div>
      {compact ? (
        <ul className="mt-3 space-y-1.5 text-[13px]">{seg.map(s => <li key={s.k} className="flex items-center gap-2"><i aria-hidden className={cn('w-2.5 h-2.5 rounded-[3px] shrink-0', s.hatch && 'pita-selisih')} style={{ background: s.hatch ? undefined : s.color }} /><span className="flex-1 text-muted">{s.label}</span><span className="num font-medium">{nf(s.v, 1)} t</span><span className="num text-xs text-faint w-[34px] text-right">{nf((s.v / timbulan) * 100, 0)}%</span></li>)}</ul>
      ) : (
      <ul className="mt-3 grid sm:grid-cols-3 gap-3">
        {seg.map(s => (
          <li key={s.k} className="flex gap-2.5">
            <i aria-hidden className={cn('mt-1.5 w-3 h-3 rounded-[3px] shrink-0', s.hatch && 'pita-selisih')} style={{ background: s.hatch ? undefined : s.color }} />
            <div><p className="text-xs text-muted">{s.label}</p><p className="serif num text-[24px] leading-tight">{nf(s.v, 1)} <span className="text-xs text-muted font-sans">t · {nf((s.v / timbulan) * 100, 0)}%</span></p><p className="text-[11px] text-faint">{s.text}</p></div>
          </li>
        ))}
      </ul>
      )}
    </div>
  )
}
