import { useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type SelectHTMLAttributes } from 'react'
import { nf } from '../lib/format'
import type { Level } from '../lib/data'

export const cn = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

export function Card({ children, className, id, tilt }: { children: ReactNode; className?: string; id?: string; tilt?: boolean }) {
  const move = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5
    e.currentTarget.style.setProperty('--ry', `${(px * 7).toFixed(2)}deg`)
    e.currentTarget.style.setProperty('--rx', `${(-py * 7).toFixed(2)}deg`)
  }
  const leave = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.setProperty('--ry', '0deg'); e.currentTarget.style.setProperty('--rx', '0deg') }
  return <section id={id} onPointerMove={tilt ? move : undefined} onPointerLeave={tilt ? leave : undefined}
    className={cn('bg-surface border border-line rounded-md min-w-0', tilt && 'tilt shadow-lift hover:border-line-strong', className)}>{children}</section>
}

export function CardHead({ eyebrow, title, aside }: { eyebrow?: string; title: ReactNode; aside?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-4 px-5 pt-4 pb-3 border-b border-line">
      <div>
        {eyebrow && <p className="eyebrow mb-0.5">{eyebrow}</p>}
        <h2 className="serif text-[19px] leading-tight font-medium tracking-tight">{title}</h2>
      </div>
      {aside && <div className="text-xs text-muted shrink-0">{aside}</div>}
    </header>
  )
}

type Tone = 'neutral' | 'ok' | 'warn' | 'alert' | 'crit' | 'brand'
const TONES: Record<Tone, string> = {
  neutral: 'bg-wash text-muted border-line',
  ok: 'bg-ok-soft text-ok border-ok/25',
  warn: 'bg-warn-soft text-warn border-warn/30',
  alert: 'bg-alert-soft text-alert border-alert/30',
  crit: 'bg-crit-soft text-crit border-crit/30',
  brand: 'bg-brand-soft text-brand border-brand/25',
}
export const levelTone = (l: Level): Tone => ({ normal: 'ok', siaga: 'warn', lampaui: 'alert', kritis: 'crit' } as const)[l]

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-sm border px-1.5 py-px text-[11px] font-medium leading-5 whitespace-nowrap', TONES[tone], className)}>{children}</span>
}

export function Alert({ tone = 'neutral', title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  const bar = { neutral: 'bg-line-strong', ok: 'bg-ok', warn: 'bg-warn', alert: 'bg-alert', crit: 'bg-crit', brand: 'bg-brand' }[tone]
  return (
    <div role="status" className="flex border border-line rounded-sm overflow-hidden bg-surface">
      <span className={cn('w-1 shrink-0', bar)} />
      <div className="px-3 py-2 text-[13px] leading-snug">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div className="text-muted">{children}</div>
      </div>
    </div>
  )
}

export function Button({ variant = 'default', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'ghost' }) {
  return (
    <button
      {...p}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-sm px-3 h-8 text-[13px] font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed',
        variant === 'primary' && 'bg-brand text-white hover:bg-[#0d6b3b]',
        variant === 'default' && 'bg-surface border border-line-strong text-ink hover:bg-wash',
        variant === 'ghost' && 'text-muted hover:text-ink hover:bg-wash',
        className,
      )}
    />
  )
}

export function Select({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cn('h-8 rounded-sm border border-line-strong bg-surface px-2 text-[13px] text-ink disabled:opacity-50', className)} />
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-muted mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-faint mt-1">{hint}</span>}
    </label>
  )
}
export const inputCls = 'h-8 w-full rounded-sm border border-line-strong bg-surface px-2 text-[13px] num disabled:bg-wash disabled:text-faint'

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { v: T; l: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-sm border border-line-strong bg-surface">
      {options.map((o, i) => (
        <button
          key={o.v} role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}
          className={cn('h-7 px-2.5 text-xs font-medium transition-colors', i > 0 && 'border-l border-line-strong', value === o.v ? 'bg-ink text-white' : 'text-muted hover:bg-wash')}
        >{o.l}</button>
      ))}
    </div>
  )
}

/** Progress dengan penanda ambang. marks: posisi 0..1 dari max. */
export function Meter({ value, max, tone, marks, height = 6, label = 'Indikator' }: { label?: string; value: number; max: number; tone: Tone; marks?: { at: number; label?: string }[]; height?: number }) {
  const col = { neutral: 'bg-faint', ok: 'bg-ok', warn: 'bg-warn', alert: 'bg-alert', crit: 'bg-crit', brand: 'bg-brand' }[tone]
  return (
    <div className="relative rounded-full bg-wash" style={{ height }} role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', col)} style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      {marks?.map(m => (
        <span key={m.at} className="absolute -top-0.5 -bottom-0.5 w-px bg-ink/60" style={{ left: `${(m.at / max) * 100}%` }} />
      ))}
    </div>
  )
}

export function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(target); from.current = target; return }
    const start = performance.now(); const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms)
      const e = 1 - Math.pow(1 - p, 3)
      const val = a + (target - a) * e
      setV(val); from.current = val
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

export function AnimatedNumber({ value, decimals = 0, className }: { value: number; decimals?: number; className?: string }) {
  const v = useCountUp(value)
  return <span className={cn('num', className)}>{nf(v, decimals)}</span>
}

export function Pulse({ tone = 'ok', active = true }: { tone?: 'ok' | 'warn' | 'crit' | 'off'; active?: boolean }) {
  const c = { ok: 'bg-ok', warn: 'bg-warn', crit: 'bg-crit', off: 'bg-faint' }[tone]
  return (
    <span className="relative inline-flex h-2 w-2" aria-hidden>
      {active && tone !== 'off' && <span className={cn('absolute inset-0 rounded-full opacity-60 pulse-ring', c)} />}
      <span className={cn('relative h-2 w-2 rounded-full', c)} />
    </span>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <p className="num text-xl font-semibold leading-tight mt-0.5">{value}</p>
      {sub && <p className="text-xs text-muted mt-0.5">{sub}</p>}
    </div>
  )
}

export function StatusTag({ s }: { s: 'V' | 'E' | 'A' }) {
  const t = { V: ['Terverifikasi dari dokumentasi produsen', 'ok'], E: ['Estimasi', 'warn'], A: ['Asumsi desain', 'neutral'] } as const
  return <span title={t[s][0]}><Badge tone={t[s][1] as Tone}>[{s}]</Badge></span>
}
