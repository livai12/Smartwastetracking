import { useEffect, useState } from 'react'
import { useStore, ROLES, type Role, type PageId } from './lib/store'
import { Badge, Select, cn } from './components/ui'
import { ICONS } from './components/viz'
import { Bell, Toast, PAGES } from './components/shell'
import { DAYS, HARI, KECS } from './lib/data'
import { fmtDate } from './lib/format'
import Kendali from './pages/Kendali'
import Tps from './pages/Tps'
import Rit from './pages/Rit'
import Laporan from './pages/Laporan'
import Aturan from './pages/Aturan'
import { Petugas, Warga } from './pages/Lapangan'

const VIEW: Record<PageId, () => React.JSX.Element> = { kendali: Kendali, tps: Tps, rit: Rit, laporan: Laporan, aturan: Aturan, petugas: Petugas, warga: Warga }
const GROUPS = ['Operasional', 'Analisis', 'Sistem', 'Aplikasi lapangan']
const WITH_DATE: PageId[] = ['kendali', 'rit', 'laporan']
const WITH_KEC: PageId[] = ['kendali', 'tps', 'rit', 'laporan']

function NavItem({ id, on, mobile }: { id: PageId; on: boolean; mobile?: boolean }) {
  const setTab = useStore().setTab
  return (
    <button onClick={() => setTab(id)} aria-current={on ? 'page' : undefined}
      className={cn('group relative flex items-center gap-3 text-[14px] transition-colors btn-press',
        mobile ? 'flex-col gap-0.5 px-3 py-2 min-w-[76px] text-[11px] flex-1' : 'w-full h-11 px-3 rounded-md',
        on ? (mobile ? 'text-brand font-semibold' : 'bg-surface text-ink font-semibold shadow-lift') : 'text-muted hover:text-ink hover:bg-surface/70')}>
      {!mobile && <span aria-hidden className={cn('absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-brand origin-center transition-transform duration-300', on ? 'scale-y-100' : 'scale-y-0')} />}
      <span className={cn('grid place-items-center transition-transform duration-300', on ? 'text-brand scale-110' : 'group-hover:scale-110')}>{ICONS[id]}</span>
      <span>{mobile ? PAGES[id].label.split(' ')[0] : PAGES[id].label}</span>
    </button>
  )
}

function Nav({ mobile, pages, page }: { mobile?: boolean; pages: PageId[]; page: PageId }) {
  return (
    <nav aria-label="Navigasi utama" className={mobile ? 'flex overflow-x-auto' : 'px-3 space-y-4'}>
      {mobile ? pages.map(id => <NavItem key={id} id={id} on={id === page} mobile />) : GROUPS.map(g => {
        const items = pages.filter(id => PAGES[id].group === g)
        if (!items.length) return null
        return (
          <div key={g}>
            <p className="px-3 mb-1 text-[11.5px] font-medium text-faint">{g}</p>
            <ul className="space-y-0.5">{items.map(id => <li key={id}><NavItem id={id} on={id === page} /></li>)}</ul>
          </div>
        )
      })}
    </nav>
  )
}

export default function App() {
  const s = useStore()
  const pages = ROLES[s.role].pages
  const page: PageId = pages.includes(s.tab) ? s.tab : pages[0]
  const Page = VIEW[page]
  const [motion, setMotion] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => { document.documentElement.dataset.motion = motion ? 'on' : 'off' }, [motion])
  useEffect(() => { document.title = `${PAGES[page].title} · Smart Waste Tracking Malang` }, [page])

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[70] focus:bg-ink focus:text-white focus:px-3 focus:py-2">Lewati ke konten</a>

      <aside className="hidden lg:flex flex-col sticky top-0 h-screen bg-wash/80 border-r border-line no-print">
        <div className="px-5 pt-5 pb-4 flex items-center gap-3">
          <span className="grid place-items-center w-10 h-10 bg-leaf text-ink rounded-md shrink-0 shadow-lift" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round"><path d="M4 18h14M6 18V9h10v9M9 9V5h4v4" /></svg>
          </span>
          <div><p className="serif text-[18px] leading-tight font-semibold">Smart Waste Tracking</p><p className="text-xs text-muted">DLH Kota Malang</p></div>
        </div>
        <div className="flex-1 overflow-y-auto py-2"><Nav pages={pages} page={page} /></div>
        <div className="p-4 border-t border-line space-y-3 text-xs">
          <label className="block"><span className="block text-muted mb-1">Masuk sebagai</span>
            <Select value={s.role} onChange={e => s.setRole(e.target.value as Role)} aria-label="Pilih peran pengguna" className="w-full !h-9">
              {(Object.keys(ROLES) as Role[]).map(r => <option key={r} value={r}>{ROLES[r].label}</option>)}
            </Select>
          </label>
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => s.setLive(!s.live)} aria-pressed={s.live} className="chip inline-flex items-center gap-2 !h-8"><span className={cn('w-2 h-2 rounded-full', s.live ? 'bg-ok dot-live' : 'bg-faint')} aria-hidden />{s.live ? 'Data langsung' : 'Data dijeda'}</button>
            <button onClick={() => setMotion(m => !m)} aria-pressed={motion} className="chip !h-8">{motion ? 'Animasi: hidup' : 'Animasi: mati'}</button>
          </div>
          <Badge tone="warn" className="w-full justify-center !h-6">{s.online ? 'Backend terhubung · data simulasi' : 'Prototipe · mode lokal'}</Badge>
        </div>
      </aside>

      <div className="min-w-0 flex flex-col pb-[76px] lg:pb-0">
        <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur border-b border-line no-print">
          <div className="h-1.5 flex" role="img" aria-label={`Pita neraca massa hari ini: reduksi hulu ${s.hulu.toFixed(1)} ton, masuk TPA ${s.tpa.toFixed(1)} ton, selisih ${Math.max(s.selisih, 0).toFixed(1)} ton`}>
            <span className="bg-leaf" style={{ flexGrow: s.hulu }} /><span className="bg-alert" style={{ flexGrow: s.tpa }} /><span className="pita-selisih" style={{ flexGrow: Math.max(s.selisih, 0) }} />
          </div>
          <div className="px-4 lg:px-8 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="lg:hidden flex items-center gap-2 mr-1">
              <span className="grid place-items-center w-8 h-8 bg-leaf text-ink rounded-sm" aria-hidden><svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round"><path d="M4 18h14M6 18V9h10v9M9 9V5h4v4" /></svg></span>
            </div>
            <div className="min-w-0 mr-auto"><h1 className="serif text-[22px] leading-tight font-semibold truncate">{PAGES[page].title}</h1><p className="text-xs text-muted truncate">{PAGES[page].sub}</p></div>
            {WITH_DATE.includes(page) && (
              <div className="flex items-center gap-1.5">
                <button className="chip !h-9 !w-9 !p-0 disabled:opacity-40" disabled={s.dayIdx === 0} onClick={() => s.setDayIdx(s.dayIdx - 1)} aria-label="Hari sebelumnya">‹</button>
                <Select value={s.dayIdx} onChange={e => s.setDayIdx(+e.target.value)} aria-label="Pilih tanggal" className="!h-9 text-[13px]">
                  {[...DAYS].reverse().map(d => <option key={d.idx} value={d.idx}>{fmtDate(d.date, true)}{d.idx === HARI - 1 ? ' (hari ini)' : ''}</option>)}
                </Select>
                <button className="chip !h-9 !w-9 !p-0 disabled:opacity-40" disabled={s.dayIdx === HARI - 1} onClick={() => s.setDayIdx(s.dayIdx + 1)} aria-label="Hari berikutnya">›</button>
              </div>
            )}
            {WITH_KEC.includes(page) && (
              <Select value={s.kec} onChange={e => s.setKec(e.target.value as typeof s.kec)} aria-label="Filter kecamatan" className="!h-9 text-[13px]"><option value="Semua">Semua kecamatan</option>{KECS.map(k => <option key={k}>{k}</option>)}</Select>
            )}
            {pages.some(p => p === 'kendali') && <Bell />}
            <label className="lg:hidden block"><span className="sr-only">Masuk sebagai</span>
              <Select value={s.role} onChange={e => s.setRole(e.target.value as Role)} aria-label="Pilih peran pengguna" className="!h-9 max-w-[150px] text-xs">{(Object.keys(ROLES) as Role[]).map(r => <option key={r} value={r}>{ROLES[r].short}</option>)}</Select>
            </label>
          </div>
        </header>
        <main id="main" key={page} className="flex-1 px-4 lg:px-8 py-5 page-in"><Page /></main>
      </div>

      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur border-t border-line no-print"><Nav mobile pages={pages} page={page} /></div>
      <Toast />
    </div>
  )
}
