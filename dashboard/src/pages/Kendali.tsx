import { lazy, Suspense, useEffect, useState } from 'react'
import { useStore, ROLES } from '../lib/store'
import { Card, Badge, Button, AnimatedNumber, cn, levelTone } from '../components/ui'
import { LoadGauge, Sparkline, Tank, BalanceBar, TONE_VAR, toneOf } from '../components/viz'
import { DAYS, HARI, deviceAlerts, tpaLevel, tpsById, type Device } from '../lib/data'
import { buildActions, type ActionItem } from '../lib/actions'
import { DEFAULT_LAYERS, type Layers, type Scene } from '../components/GeoMap'
import { nf, ageLabel, fmtTime } from '../lib/format'

const GeoMap = lazy(() => import('../components/GeoMap'))

export default function Kendali() {
  const s = useStore()
  const [scene, setScene] = useState<Scene>('operasi')
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS)
  const [sel, setSel] = useState<string | null>(null)
  const [tab, setTab] = useState<'tindakan' | 'rit' | 'aktivitas'>('tindakan')
  const canDispatch = s.role === 'admin'
  const canRit = ROLES[s.role].pages.includes('rit')

  const lv = tpaLevel(s.tpa)
  const spark = DAYS.slice(HARI - 14).map((d, i, a) => (i === a.length - 1 ? s.tpa : d.tpa))
  const ldds = s.devices.filter(d => d.type === 'LDDS75')
  const ready = ldds.filter(d => d.fill >= s.settings.fill)
  const acts = buildActions(s)
  const matched = s.recRows.filter(r => r.status === 'cocok').length
  const noQr = s.recRows.filter(r => r.status === 'tanpa-ritasi' && !r.manual).length
  const selDev = s.devices.find(d => d.id === sel) ?? null
  const taskOf = (id: string) => s.tasks.find(t => t.devId === id && !t.done)

  /* perintah dari halaman lain (Lihat di peta) memindahkan tab feed ke tindakan agar konteksnya terlihat */
  useEffect(() => { if (s.mapCmd) setTab('tindakan') }, [s.mapCmd])

  return (
    <div className="space-y-5">
      <section aria-label="Ringkasan hari ini" className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1.15fr_1fr_1fr_1.1fr] stagger">
        <Card tilt className="p-4">
          <div className="flex items-center justify-between"><h2 className="text-[13px] font-semibold">Beban TPA Supit Urang</h2><Badge tone={levelTone(lv.level)}>{lv.label}</Badge></div>
          <LoadGauge ton={s.tpa} />
          <div className="flex items-center justify-between -mt-1"><span className="text-xs text-muted">14 hari terakhir</span><Sparkline values={spark} tone={TONE_VAR[toneOf(s.tpa)]} w={130} /></div>
        </Card>

        <Card tilt className="p-4 flex flex-col">
          <h2 className="text-[13px] font-semibold">TPS siap diangkut</h2>
          <p className="mt-2 flex items-baseline gap-2"><AnimatedNumber value={ready.length} className="serif text-[52px] leading-none font-medium" /><span className="text-sm text-muted">dari {ldds.length} TPS bersensor</span></p>
          <p className="text-xs text-muted mt-0.5">Keterisian ≥ {s.settings.fill}%</p>
          <ul className="mt-3 space-y-2 flex-1">
            {ready.length === 0 && <li className="text-[13px] text-muted flex items-center gap-2"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden><circle cx="10" cy="10" r="9" fill="var(--color-brand-soft)" /><path d="M5.5 10.4l3 3 6-6.6" stroke="var(--color-brand)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="check-draw" /></svg>Semua TPS di bawah ambang.</li>}
            {ready.slice(0, 3).map(d => {
              const tk = taskOf(d.id)
              return (
                <li key={d.id} className="flex items-center gap-2">
                  <button className="flex-1 min-w-0 text-left text-[13px] hover:underline" onClick={() => s.sendMapCmd({ type: 'focus-dev', devId: d.id })}><span className="font-medium">{d.name.replace('TPS ', '')}</span> <span className="num text-alert font-semibold">{Math.round(d.fill)}%</span></button>
                  {canDispatch && <Button variant={tk ? 'default' : 'primary'} className="!h-7 !px-2 !text-xs" disabled={!!tk} onClick={() => s.dispatch(d.id)}>{tk ? 'Truk berjalan' : 'Kirim truk'}</Button>}
                </li>
              )
            })}
            {ready.length > 3 && <li className="text-xs text-muted">dan {ready.length - 3} lainnya di daftar tindakan</li>}
          </ul>
        </Card>

        <Card tilt className="p-4 flex flex-col">
          <h2 className="text-[13px] font-semibold">Rit hari ini</h2>
          <p className="mt-2 flex items-baseline gap-2"><AnimatedNumber value={s.recRows.length} className="serif text-[52px] leading-none font-medium" /><span className="text-sm text-muted">rit ditimbang · {nf(s.tpa, 1)} t</span></p>
          <div className="mt-4"><div className="flex justify-between text-xs mb-1"><span className="text-muted">Tertaut ke scan QR</span><span className="num font-medium">{nf((matched / Math.max(1, s.recRows.length)) * 100, 0)}%</span></div>
            <div className="h-2 rounded-full bg-wash overflow-hidden"><div className="h-full rounded-full bg-leaf bar-w" style={{ width: `${(matched / Math.max(1, s.recRows.length)) * 100}%` }} /></div></div>
          <p className="mt-3 text-[13px] flex-1">{noQr > 0 ? <><b className="num text-warn">{noQr}</b> rit belum punya scan QR. {canRit && <button className="underline underline-offset-2 text-brand font-medium" onClick={() => s.setTab('rit')}>Tinjau</button>}</> : 'Semua rit tertaut ke TPS asal.'}</p>
        </Card>

        <Card tilt className="p-4 flex flex-col">
          <h2 className="text-[13px] font-semibold">Neraca massa hari ini</h2>
          <p className="mt-2"><AnimatedNumber value={s.timbulan} decimals={1} className="serif text-[40px] leading-none font-medium" /> <span className="text-sm text-muted">t timbulan</span></p>
          <div className="mt-4"><BalanceBar timbulan={s.timbulan} hulu={s.hulu} tpa={s.tpa} selisih={s.selisih} compact /></div>
          <button className="mt-auto pt-3 text-left text-xs text-brand underline underline-offset-2 font-medium" onClick={() => s.setTab('laporan')}>Buka laporan lengkap</button>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_390px] items-start">
        <Card className="overflow-hidden shadow-lift page-in">
          <Suspense fallback={<div className="h-[640px] shimmer grid place-items-center text-sm text-muted" role="status">Menyiapkan peta 3D…</div>}>
            <div className="h-[560px] md:h-[640px]">
              <GeoMap kec={s.kec} onKec={s.setKec} stats={s.kecStats} tpa={s.tpa} devices={s.devices} selected={sel} onSelect={setSel} now={s.simNow} thr={s.settings}
                tasks={s.tasks} scene={scene} onScene={setScene} layers={layers} onLayers={setLayers} rows={s.recRows} command={s.mapCmd} onCommandDone={s.consumeMapCmd} />
            </div>
          </Suspense>
        </Card>

        <Card className="overflow-hidden xl:h-[640px] flex flex-col page-in">
          <div role="tablist" aria-label="Panel samping" className="flex border-b border-line">
            {([['tindakan', `Tindakan (${acts.length})`], ['rit', 'Rit'], ['aktivitas', 'Aktivitas']] as const).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('flex-1 h-11 text-[13px] font-medium border-b-2 -mb-px transition-colors', tab === k ? 'border-brand text-ink font-semibold' : 'border-transparent text-muted hover:text-ink')}>{l}</button>
            ))}
          </div>
          {selDev && <SelectedCard d={selDev} onClose={() => setSel(null)} canDispatch={canDispatch} />}
          <div className="flex-1 overflow-y-auto min-h-[260px]" role="tabpanel">
            {tab === 'tindakan' && <Tindakan acts={acts} canDispatch={canDispatch} taskOf={taskOf} />}
            {tab === 'rit' && <RitList />}
            {tab === 'aktivitas' && <Aktivitas />}
          </div>
        </Card>
      </section>
    </div>
  )
}

const SEV = { 3: { label: 'Mendesak', tone: 'alert' }, 2: { label: 'Perlu dicek', tone: 'warn' }, 1: { label: 'Pantau', tone: 'neutral' } } as const

function Tindakan({ acts, canDispatch, taskOf }: { acts: ActionItem[]; canDispatch: boolean; taskOf: (id: string) => unknown }) {
  const s = useStore()
  if (acts.length === 0) return (
    <div className="p-8 text-center">
      <svg className="mx-auto pop" width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden><circle cx="28" cy="28" r="26" fill="var(--color-brand-soft)" /><path d="M16 29l8 8 16-17" stroke="var(--color-brand)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="check-draw" /></svg>
      <p className="mt-3 font-semibold">Tidak ada yang perlu ditindak</p>
      <p className="text-sm text-muted mt-1">Semua TPS di bawah ambang, perangkat mengirim data, dan rit tertaut ke QR.</p>
    </div>
  )
  return (
    <ul className="divide-y divide-line stagger">
      {acts.map(a => {
        const tk = a.devId ? taskOf(a.devId) : null
        return (
          <li key={a.id} className="px-4 py-3">
            <div className="flex items-start gap-3">
              <span className={cn('mt-1 w-2.5 h-2.5 rounded-full shrink-0', a.sev === 3 ? 'bg-alert' : a.sev === 2 ? 'bg-warn' : 'bg-faint')} aria-hidden />
              <div className="flex-1 min-w-0">
                <p className="text-[13.5px] font-semibold leading-snug">{a.title}</p>
                <p className="text-xs text-muted mt-0.5">{a.detail}</p>
                <div className="mt-2 flex gap-2 flex-wrap">
                  {a.kind === 'penuh' && a.devId && canDispatch && <Button variant="primary" className="!h-7 !text-xs" disabled={!!tk} onClick={() => s.dispatch(a.devId!)}>{tk ? 'Truk berjalan' : 'Kirim truk'}</Button>}
                  {a.devId && <Button className="!h-7 !text-xs" onClick={() => s.sendMapCmd({ type: 'focus-dev', devId: a.devId })}>Lihat di peta</Button>}
                  {a.kind === 'rit' && ROLES[s.role].pages.includes('rit') && <Button className="!h-7 !text-xs" onClick={() => s.setTab('rit')}>Tinjau rit</Button>}
                  {a.kind === 'tpa' && <Button className="!h-7 !text-xs" onClick={() => s.sendMapCmd({ type: 'scene', scene: 'tpa' })}>Buka zona TPA</Button>}
                </div>
              </div>
              <Badge tone={SEV[a.sev].tone}>{SEV[a.sev].label}</Badge>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function RitList() {
  const s = useStore()
  const rows = [...s.recRows].sort((a, b) => b.time.localeCompare(a.time)).slice(0, 40)
  return (
    <div>
      <p className="px-4 pt-3 pb-1 text-xs text-muted">Klik rit untuk mengikuti truknya di peta.</p>
      <ul className="divide-y divide-line">
        {rows.map(r => (
          <li key={r.id}>
            <button className="w-full text-left px-4 py-2.5 hover:bg-wash flex items-center gap-3" onClick={() => s.sendMapCmd({ type: 'follow-trip', tripId: r.id })} aria-label={`Ikuti truk ${r.plate}, ${tpsById(r.tpsId).name}`}>
              <span className="num text-xs text-faint w-[38px]">{r.time}</span>
              <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium num truncate">{r.plate}</span><span className="block text-xs text-muted truncate">{tpsById(r.tpsId).name}</span></span>
              <span className="num text-[13px] font-medium">{nf(r.neto, 1)} t</span>
              <span className={cn('w-2 h-2 rounded-full', r.status === 'cocok' ? 'bg-ok' : 'bg-warn')} title={r.status === 'cocok' ? 'Tertaut QR' : 'Tanpa scan QR'} aria-label={r.status === 'cocok' ? 'Tertaut QR' : 'Tanpa scan QR'} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Aktivitas() {
  const s = useStore()
  if (s.events.length === 0) return <p className="p-5 text-sm text-muted">Belum ada aktivitas. Peristiwa muncul di sini saat sensor melewati ambang, truk dikirim, atau input manual disimpan.</p>
  return <ul className="divide-y divide-line">{s.events.map(e => <li key={e.id} className="px-4 py-2.5 text-[13px] flex gap-3 page-in"><span className="num text-xs text-faint pt-0.5">{fmtTime(e.at)}</span><span className={e.level === 'alert' ? 'text-alert' : ''}>{e.text}</span></li>)}</ul>
}

function SelectedCard({ d, onClose, canDispatch }: { d: Device; onClose: () => void; canDispatch: boolean }) {
  const s = useStore()
  const age = (s.simNow - d.lastSeenAt) / 60000
  const stale = age > s.settings.silentH * 60
  const tk = s.tasks.find(t => t.devId === d.id && !t.done)
  const al = deviceAlerts(d, s.simNow, s.settings)
  const isSens = d.type === 'LDDS75'
  return (
    <div className="border-b border-line bg-brand-soft/50 p-4 page-in">
      <div className="flex items-start gap-3">
        {isSens && <Tank fill={d.fill} tone={stale ? 'mute' : d.fill >= s.settings.fill ? 'alert' : d.fill >= s.settings.fill * 0.75 ? 'warn' : 'ok'} threshold={s.settings.fill} stale={stale} />}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2"><div><p className="font-semibold leading-tight">{d.name}</p><p className="text-xs text-muted">{d.kec} · {d.id}</p></div><button onClick={onClose} className="text-xs underline underline-offset-2 text-muted" aria-label="Tutup detail">Tutup</button></div>
          {isSens && <p className="serif num text-[34px] leading-none mt-1">{Math.round(d.fill)}<span className="text-base text-muted">%</span></p>}
          <dl className="mt-1.5 grid grid-cols-2 gap-x-3 text-xs">
            <dt className="text-muted">Baterai</dt><dd className={cn('num', d.battV < s.settings.batt && 'text-crit font-semibold')}>{d.battV.toFixed(2)} V</dd>
            <dt className="text-muted">Sinyal</dt><dd className="num">{stale ? 'tidak ada' : `${d.rssi} dBm`}</dd>
            <dt className="text-muted">Data terakhir</dt><dd>{ageLabel(age)}</dd>
          </dl>
        </div>
      </div>
      {al.length > 0 && <ul className="mt-2 text-xs text-alert font-medium space-y-0.5">{al.map(a => <li key={a.kind}>{a.text}</li>)}</ul>}
      {isSens && canDispatch && <Button variant="primary" className="mt-3 w-full" disabled={!!tk} onClick={() => s.dispatch(d.id)}>{tk ? 'Truk angkut sedang berjalan' : 'Kirim truk angkut'}</Button>}
    </div>
  )
}
