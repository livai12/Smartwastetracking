import { useStore, ROLES, type TabId, type Role } from './lib/store'
import { Badge, Select, cn } from './components/ui'
import { DAYS, HARI, KECS } from './lib/data'
import { fmtDate, nf } from './lib/format'
import Ringkasan from './tabs/Ringkasan'
import Telemetri from './tabs/Telemetri'
import Rekonsiliasi from './tabs/Rekonsiliasi'
import Lapangan from './tabs/Lapangan'
import Rancangan from './tabs/Rancangan'

const TABS: { id: TabId; n: string; label: string; short: string }[] = [
  { id: 'ringkasan', n: '01', label: 'Ringkasan Eksekutif DLH', short: 'Ringkasan' },
  { id: 'telemetri', n: '02', label: 'Peta & Telemetri IoT', short: 'Telemetri' },
  { id: 'rekonsiliasi', n: '03', label: 'Rekonsiliasi Ritasi & Timbangan', short: 'Rekonsiliasi' },
  { id: 'lapangan', n: '04', label: 'Lapangan & Portal Warga', short: 'Lapangan' },
  { id: 'rancangan', n: '05', label: 'Rancangan & Dasar Keputusan', short: 'Rancangan' },
]

export default function App() {
  const s = useStore()
  const allowed = ROLES[s.role].tabs
  const Page = { ringkasan: Ringkasan, telemetri: Telemetri, rekonsiliasi: Rekonsiliasi, lapangan: Lapangan, rancangan: Rancangan }[allowed.includes(s.tab) ? s.tab : allowed[0]]
  const showDate = s.tab === 'ringkasan' || s.tab === 'rekonsiliasi'
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-surface/90 backdrop-blur border-b border-line sticky top-0 z-40 no-print">
        <div className="flex h-1.5" role="img" aria-label={`Pita neraca massa hari ini: reduksi hulu ${nf(s.hulu,1)} ton, masuk TPA ${nf(s.tpa,1)} ton, selisih tak terlacak ${nf(Math.max(s.selisih,0),1)} ton`}>
          <span className="bg-brand" style={{ flexGrow: s.hulu }} />
          <span className="bg-alert" style={{ flexGrow: s.tpa }} />
          <span className="pita-selisih" style={{ flexGrow: Math.max(s.selisih, 0) }} />
        </div>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-ink focus:text-white focus:px-3 focus:py-2">Lewati ke konten</a>
        <div className="max-w-[1480px] mx-auto px-5 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-3 pb-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid place-items-center w-9 h-9 bg-leaf text-ink rounded-sm shrink-0" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 16h14M5 16V8h10v8M8 8V4h4v4M8 12h4" /></svg>
              </span>
              <div className="min-w-0">
                <h1 className="serif text-[19px] sm:text-[22px] leading-none font-semibold tracking-tight whitespace-nowrap">Smart Waste Tracking</h1>
                <p className="text-[11.5px] text-muted mt-1 truncate">Pemantauan neraca massa sampah hulu–hilir · Kota Malang · Kelompok 19</p>
              </div>
              <Badge tone="warn" className="hidden md:inline-flex ml-2">PoC akademik · data simulasi</Badge>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <label className="flex items-center gap-2 text-xs text-muted">Peran
                <Select value={s.role} onChange={e => s.setRole(e.target.value as Role)} aria-label="Pilih peran pengguna" className="min-w-52">
                  {(Object.keys(ROLES) as Role[]).map(r => <option key={r} value={r}>{ROLES[r].label}</option>)}
                </Select>
              </label>
              <Badge tone="brand">{ROLES[s.role].akses}</Badge>
            </div>
          </div>
          <nav aria-label="Navigasi utama" className="flex gap-0 -mb-px overflow-x-auto">
            {TABS.filter(t => allowed.includes(t.id)).map(t => {
              const on = (allowed.includes(s.tab) ? s.tab : allowed[0]) === t.id
              return (
                <button key={t.id} onClick={() => s.setTab(t.id)} aria-current={on ? 'page' : undefined}
                  className={cn('group flex items-baseline gap-2 px-4 py-2.5 border-b-2 text-[13.5px] whitespace-nowrap transition-colors', on ? 'border-brand text-ink font-semibold' : 'border-transparent text-muted hover:text-ink hover:border-line-strong')}>
                  <span className={cn('font-mono text-[11px]', on ? 'text-brand' : 'text-faint')}>{t.n}</span>
                  <span className="hidden lg:inline">{t.label}</span><span className="lg:hidden">{t.short}</span>
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      {(showDate || s.tab === 'telemetri') && (
        <aside aria-label="Filter data" className="bg-wash border-b border-line no-print">
          <div className="max-w-[1480px] mx-auto px-5 lg:px-8 py-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
            {showDate && (
              <div className="flex items-center gap-2">
                <span>Tanggal</span>
                <button className="h-7 w-7 border border-line-strong bg-surface rounded-sm disabled:opacity-40" disabled={s.dayIdx === 0} onClick={() => s.setDayIdx(s.dayIdx - 1)} aria-label="Hari sebelumnya">‹</button>
                <Select value={s.dayIdx} onChange={e => s.setDayIdx(+e.target.value)} aria-label="Pilih tanggal" className="!h-7 text-xs">
                  {[...DAYS].reverse().map(d => <option key={d.idx} value={d.idx}>{fmtDate(d.date, true)}{d.idx === HARI - 1 ? ' (hari ini)' : ''}</option>)}
                </Select>
                <button className="h-7 w-7 border border-line-strong bg-surface rounded-sm disabled:opacity-40" disabled={s.dayIdx === HARI - 1} onClick={() => s.setDayIdx(s.dayIdx + 1)} aria-label="Hari berikutnya">›</button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span>Kecamatan</span>
              <Select value={s.kec} onChange={e => s.setKec(e.target.value as typeof s.kec)} aria-label="Filter kecamatan global" className="!h-7 text-xs"><option>Semua</option>{KECS.map(k => <option key={k}>{k}</option>)}</Select>
            </div>
            <span className="ml-auto hidden md:block">Filter berlaku pada Ringkasan, Telemetri, dan Rekonsiliasi.</span>
          </div>
        </aside>
      )}

      <main id="main" className="flex-1 max-w-[1480px] w-full mx-auto px-5 lg:px-8 py-7">
        <Page />
      </main>

      <footer className="border-t border-line bg-surface no-print">
        <div className="max-w-[1480px] mx-auto px-5 lg:px-8 py-5 grid gap-4 md:grid-cols-[1.4fr_1fr] text-xs text-muted">
          <p className="leading-relaxed max-w-3xl">Prototipe PoC dari proposal <i>Smart Waste Tracking: Digitalisasi Pemantauan Aliran Sampah Kota Malang</i>. Rancangan masih konseptual dan akademik; belum diterapkan maupun disetujui Pemerintah Kota Malang atau DLH. Angka harian, nama titik pilot, dan alokasi kecamatan adalah simulasi. Sumber angka dasar: DLH Kota Malang (Satu Data 2024), BPS KDA 2026, Kementerian PUPR 2021, ANTARA Jatim 2026.</p>
          <p className="md:text-right leading-relaxed">M. Hikari Reiziq Rakhmadinta (5027241079)<br />Ni'mah Fauziyyah Atok (5027241103)<br />Naufal Ardhana (5027241118)<br /><span className="text-faint">Praktikum Smart City · ITS · Kelompok 19</span></p>
        </div>
      </footer>
    </div>
  )
}
