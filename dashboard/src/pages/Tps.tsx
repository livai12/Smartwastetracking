import { useState } from 'react'
import { useStore, ROLES } from '../lib/store'
import { Card, Badge, Button, Field, Select, inputCls, AnimatedNumber, Segmented, Pulse, cn } from '../components/ui'
import { Tank } from '../components/viz'
import { GATEWAYS, deviceAlerts, type Device } from '../lib/data'
import { nf, ageLabel } from '../lib/format'

type Filter = 'semua' | 'tindak' | 'normal'

export default function Tps() {
  const s = useStore()
  const [filter, setFilter] = useState<Filter>('semua')
  const thr = s.settings
  const canDispatch = s.role === 'admin'
  const ldds = s.devices.filter(d => d.type === 'LDDS75' && (s.kec === 'Semua' || d.kec === s.kec))
  const alertOf = (d: Device) => deviceAlerts(d, s.simNow, thr)
  const list = ldds.filter(d => filter === 'semua' || (filter === 'tindak' ? alertOf(d).length > 0 : alertOf(d).length === 0))
    .sort((a, b) => b.fill - a.fill)
  const nFull = ldds.filter(d => d.fill >= thr.fill).length
  const fac = s.devices.filter(d => d.type === 'LCC01-LB' && (s.kec === 'Semua' || d.kec === s.kec))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <p className="text-[13.5px] text-muted"><b className="text-ink num">{ldds.length}</b> TPS bersensor · <b className={cn('num', nFull ? 'text-alert' : 'text-ink')}>{nFull}</b> melewati ambang {thr.fill}%</p>
        <Segmented label="Filter TPS" value={filter} onChange={setFilter} options={[{ v: 'semua', l: 'Semua' }, { v: 'tindak', l: 'Perlu tindakan' }, { v: 'normal', l: 'Normal' }]} />
      </div>

      {list.length === 0 ? (
        <Card className="p-8 text-center"><p className="font-semibold">Tidak ada TPS pada filter ini</p><p className="text-sm text-muted mt-1">Ubah filter atau pilih kecamatan lain di bilah atas.</p></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 stagger">
          {list.map(d => <TpsCard key={d.id} d={d} canDispatch={canDispatch} />)}
        </div>
      )}

      <section aria-labelledby="hulu-h" className="space-y-3">
        <h2 id="hulu-h" className="serif text-[22px] font-semibold">Penimbangan fasilitas hulu</h2>
        {fac.length === 0 ? <p className="text-sm text-muted">Tidak ada fasilitas hulu pada kecamatan ini.</p> : (
          <div className="grid gap-4 lg:grid-cols-3 stagger">{fac.map(d => <FacCard key={d.id} d={d} />)}</div>
        )}
      </section>

      <section aria-labelledby="gw-h" className="space-y-3">
        <h2 id="gw-h" className="serif text-[22px] font-semibold">Gateway LoRaWAN</h2>
        <div className="grid gap-4 md:grid-cols-2 stagger">
          {GATEWAYS.map(g => {
            const n = s.devices.filter(d => d.gw === g.id)
            const avg = n.reduce((a, d) => a + d.rssi, 0) / (n.length || 1)
            return (
              <Card key={g.id} className="p-4 flex items-center gap-4 lift">
                <Pulse tone="ok" active={s.live} />
                <div className="flex-1 min-w-0"><p className="font-semibold">{g.id} · {g.model}</p><p className="text-xs text-muted">{g.name}, {g.kec}</p></div>
                <div className="text-right text-xs num"><p className="text-[15px] font-semibold">{n.length} node</p><p className="text-muted">RSSI rata-rata {nf(avg, 0)} dBm</p></div>
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function TpsCard({ d, canDispatch }: { d: Device; canDispatch: boolean }) {
  const s = useStore()
  const thr = s.settings
  const age = (s.simNow - d.lastSeenAt) / 60000
  const stale = age > thr.silentH * 60
  const al = deviceAlerts(d, s.simNow, thr)
  const tk = s.tasks.find(t => t.devId === d.id && !t.done)
  const tone = stale ? 'mute' : d.fill >= thr.fill ? 'alert' : d.fill >= thr.fill * 0.75 ? 'warn' : 'ok'
  const batPct = Math.max(0, Math.min(100, ((d.battV - 3.0) / (3.7 - 3.0)) * 100))
  const bars = stale ? 0 : d.rssi > -80 ? 4 : d.rssi > -95 ? 3 : d.rssi > -108 ? 2 : 1
  return (
    <Card className={cn('p-4 lift flex flex-col', al.some(a => a.kind === 'penuh') && 'border-alert/40')}>
      <div className="flex gap-3">
        <Tank fill={d.fill} tone={tone} threshold={thr.fill} stale={stale} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold leading-tight truncate">{d.name}</p>
          <p className="text-xs text-muted">{d.kec}</p>
          <p className="serif num text-[40px] leading-none mt-1"><AnimatedNumber value={d.fill} />%</p>
          <div className="mt-1.5 flex flex-wrap gap-1">{al.length === 0 ? <Badge tone="ok">Normal</Badge> : al.map(a => <Badge key={a.kind} tone={a.kind === 'penuh' ? 'alert' : a.kind === 'senyap' ? 'crit' : 'warn'}>{a.kind === 'penuh' ? 'Penuh' : a.kind === 'senyap' ? 'Senyap' : a.kind === 'baterai' ? 'Baterai rendah' : 'Sinyal lemah'}</Badge>)}</div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] text-muted">
        <div><p>Baterai</p><div className="h-1.5 mt-1 rounded-full bg-wash overflow-hidden"><div className={cn('h-full rounded-full bar-w', d.battV < thr.batt ? 'bg-crit' : 'bg-leaf')} style={{ width: `${batPct}%` }} /></div><p className="num mt-0.5 text-ink">{d.battV.toFixed(2)} V</p></div>
        <div><p>Sinyal</p><div className="flex items-end gap-0.5 h-3.5 mt-1" role="img" aria-label={`Kekuatan sinyal ${bars} dari 4`}>{[1, 2, 3, 4].map(i => <i key={i} className={cn('w-1.5 rounded-[1px]', i <= bars ? 'bg-brand' : 'bg-line-strong')} style={{ height: `${i * 25}%` }} />)}</div><p className="num mt-0.5 text-ink">{stale ? '–' : `${d.rssi} dBm`}</p></div>
        <div><p>Data terakhir</p><p className="mt-1 text-ink text-xs">{ageLabel(age)}</p></div>
      </div>
      <div className="mt-3 pt-3 border-t border-line flex gap-2 mt-auto">
        {canDispatch && <Button variant={d.fill >= thr.fill ? 'primary' : 'default'} className="flex-1 !h-8 !text-xs" disabled={!!tk} onClick={() => s.dispatch(d.id)}>{tk ? 'Truk berjalan' : 'Kirim truk'}</Button>}
        <Button className="flex-1 !h-8 !text-xs" onClick={() => s.sendMapCmd({ type: 'focus-dev', devId: d.id })}>Lihat di peta</Button>
      </div>
    </Card>
  )
}

function FacCard({ d }: { d: Device }) {
  const s = useStore()
  const can = ROLES[s.role].edit.hulu
  const [kat, setKat] = useState<'organik' | 'anorganik' | 'residu'>('organik')
  const [kg, setKg] = useState('25')
  const w = d.weights!
  const total = w.organik + w.anorganik + w.residu
  const parts = [['Organik', w.organik, 'var(--color-brand)'], ['Daur ulang', w.anorganik, 'var(--color-warn)'], ['Residu', w.residu, '#7b8a80']] as const
  const age = (s.simNow - d.lastSeenAt) / 60000
  return (
    <Card className="p-4 lift">
      <div className="flex items-start justify-between gap-2"><div><p className="font-semibold leading-tight">{d.name}</p><p className="text-xs text-muted">{d.kec} · timbang terakhir {ageLabel(age)}</p></div><p className="serif num text-[28px] leading-none">{nf(total / 1000, 2)}<span className="text-xs text-muted font-sans"> t</span></p></div>
      <div className="mt-3 flex h-3 rounded-full overflow-hidden bg-wash" role="img" aria-label={parts.map(([n, v]) => `${n} ${nf(v)} kilogram`).join(', ')}>
        {parts.map(([n, v, c]) => <div key={n} className="h-full bar-w" style={{ width: `${(v / total) * 100}%`, background: c }} />)}
      </div>
      <ul className="mt-2 grid grid-cols-3 gap-2 text-xs">{parts.map(([n, v, c]) => <li key={n}><i className="inline-block w-2 h-2 rounded-[2px] mr-1.5" style={{ background: c }} aria-hidden />{n}<p className="num font-medium text-[13px]">{nf(v)} kg</p></li>)}</ul>
      <form className="mt-3 pt-3 border-t border-line flex items-end gap-2" onSubmit={e => { e.preventDefault(); const v = parseFloat(kg); if (v > 0) { s.addHuluKg(d.id, kat, v); s.notify(`${nf(v)} kg ${kat} dicatat di ${d.name}.`, 'ok') } }}>
        <Field label="Kategori"><Select value={kat} disabled={!can} onChange={e => setKat(e.target.value as typeof kat)} className="!h-8"><option value="organik">Organik</option><option value="anorganik">Daur ulang</option><option value="residu">Residu</option></Select></Field>
        <Field label="Berat (kg)"><input className={cn(inputCls, 'w-[84px]')} type="number" min="1" step="1" value={kg} disabled={!can} onChange={e => setKg(e.target.value)} /></Field>
        <Button type="submit" variant="primary" disabled={!can} className="!h-8">Catat</Button>
      </form>
      {!can && <p className="text-[11px] text-faint mt-2">Peran ini hanya melihat. Pencatatan oleh Admin dan Pengelola.</p>}
    </Card>
  )
}
