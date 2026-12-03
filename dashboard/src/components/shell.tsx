import { useEffect, useRef, useState } from 'react'
import { useStore, type PageId } from '../lib/store'
import { buildActions } from '../lib/actions'
import { ICONS } from './viz'
import { Badge, Button, cn } from './ui'
import { fmtTime } from '../lib/format'

export function Bell() {
  const s = useStore()
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const acts = buildActions(s)
  const urgent = acts.filter(a => a.sev >= 2).length
  const prev = useRef(urgent); const [ring, setRing] = useState(false)
  useEffect(() => { if (urgent > prev.current) { setRing(true); const t = setTimeout(() => setRing(false), 1900); prev.current = urgent; return () => clearTimeout(t) } prev.current = urgent }, [urgent])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus() } }
    const onClick = (e: MouseEvent) => { if (!panel.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('keydown', onKey); document.addEventListener('mousedown', onClick)
    panel.current?.querySelector<HTMLElement>('button')?.focus()
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick) }
  }, [open])
  const edit = s.role === 'admin'
  return (
    <div className="relative">
      <button ref={btn} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="dialog" aria-label={`Notifikasi, ${acts.length} tindakan`}
        className="relative grid place-items-center w-10 h-10 rounded-md border border-line-strong bg-surface hover:bg-wash btn-press">
        <span className={ring ? 'bell-ring inline-block' : 'inline-block'}>{ICONS.lonceng}</span>
        {acts.length > 0 && <span className={cn('absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-semibold text-white grid place-items-center num pop', urgent ? 'bg-alert' : 'bg-warn')}>{acts.length}</span>}
      </button>
      {open && (
        <div ref={panel} role="dialog" aria-label="Notifikasi" className="absolute right-0 mt-2 w-[min(380px,calc(100vw-24px))] max-h-[70vh] overflow-auto bg-surface border border-line-strong rounded-md shadow-lift z-50 page-in">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between"><p className="font-semibold">Perlu tindakan</p><Badge tone={urgent ? 'alert' : 'ok'}>{acts.length}</Badge></div>
          {acts.length === 0 ? <p className="p-5 text-sm text-muted">Tidak ada yang perlu ditindak. Semua TPS di bawah ambang dan perangkat mengirim data.</p> : (
            <ul className="divide-y divide-line">
              {acts.map(a => (
                <li key={a.id} className="px-4 py-3">
                  <p className="text-[13.5px] font-medium">{a.title}</p><p className="text-xs text-muted">{a.detail}</p>
                  <div className="mt-2 flex gap-2 flex-wrap">
                    {a.devId && <Button className="!h-7 !text-xs" onClick={() => { s.sendMapCmd({ type: 'focus-dev', devId: a.devId }); setOpen(false) }}>Lihat di peta</Button>}
                    {a.kind === 'penuh' && a.devId && edit && <Button variant="primary" className="!h-7 !text-xs" onClick={() => s.dispatch(a.devId!)}>Kirim truk</Button>}
                    {a.kind === 'rit' && <Button className="!h-7 !text-xs" onClick={() => { s.setTab('rit'); setOpen(false) }}>Tinjau rit</Button>}
                    {a.kind === 'tpa' && <Button className="!h-7 !text-xs" onClick={() => { s.sendMapCmd({ type: 'scene', scene: 'tpa' }); setOpen(false) }}>Buka zona TPA</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {s.events.length > 0 && (
            <div className="border-t border-line">
              <p className="px-4 pt-3 pb-1 text-xs font-medium text-muted">Aktivitas terbaru</p>
              <ul className="px-4 pb-3 space-y-1.5">{s.events.slice(0, 4).map(e => <li key={e.id} className="text-xs"><span className="num text-faint mr-1.5">{fmtTime(e.at)}</span>{e.text}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function Toast() {
  const { toast } = useStore()
  if (!toast) return null
  const c = toast.level === 'ok' ? 'bg-ink text-white' : toast.level === 'warn' ? 'bg-warn text-white' : 'bg-ink text-white'
  return (
    <div key={toast.id} role="status" className={cn('fixed left-1/2 bottom-20 lg:bottom-8 z-[60] px-4 py-2.5 rounded-md shadow-lift text-[13.5px] flex items-center gap-2.5 toast-in', c)}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden><circle cx="9" cy="9" r="8" fill="var(--color-leaf)" /><path d="M5 9.4l2.6 2.6L13 6.6" stroke="#10261a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="check-draw" /></svg>
      {toast.text}
    </div>
  )
}

export const PAGES: Record<PageId, { label: string; title: string; sub: string; group: string }> = {
  kendali: { label: 'Pusat Kendali', title: 'Pusat Kendali', sub: 'Kondisi TPS, armada, dan TPA saat ini', group: 'Operasional' },
  tps: { label: 'TPS & Sensor', title: 'TPS & Sensor', sub: 'Keterisian kontainer dan kesehatan perangkat', group: 'Operasional' },
  rit: { label: 'Rit & Timbangan', title: 'Rit & Timbangan', sub: 'Cocokkan catatan armada dengan jembatan timbang', group: 'Operasional' },
  laporan: { label: 'Laporan', title: 'Laporan', sub: 'Neraca massa dan tren beban TPA', group: 'Analisis' },
  aturan: { label: 'Pengaturan', title: 'Pengaturan', sub: 'Ambang notifikasi dan sumber data', group: 'Sistem' },
  petugas: { label: 'Aplikasi Petugas', title: 'Aplikasi Petugas Angkut', sub: 'Catat rit dengan scan QR di TPS, juga saat offline', group: 'Aplikasi lapangan' },
  warga: { label: 'Portal Setoran', title: 'Portal Setoran Warga', sub: 'Poin setoran dengan ID anonim, tanpa NIK', group: 'Aplikasi lapangan' },
}
