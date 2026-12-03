import { lazy, Suspense, useState } from 'react'
import { useStore, ROLES } from '../lib/store'
import { Card, CardHead, Badge, Button, Select, Field, inputCls, Meter, Pulse, Segmented } from '../components/ui'
import { GATEWAYS, deviceAlerts, distFromFill, sensorErr, STALE_MIN, BATT_MIN, type Device } from '../lib/data'
import { nf, ageLabel, fmtTime } from '../lib/format'

const GeoMap = lazy(() => import('../components/GeoMap'))

export default function Telemetri() {
  const s = useStore()
  const [sel, setSel] = useState<string | null>(null)
  const [cov, setCov] = useState(true)
  const list = s.devices.filter(d => s.kec === 'Semua' || d.kec === s.kec)
  const ldds = s.devices.filter(d => d.type === 'LDDS75')
  const active = s.devices.filter(d => (s.simNow - d.lastSeenAt) / 60000 <= STALE_MIN).length
  const full = ldds.filter(d => d.fill >= 80).length
  const detail = s.devices.find(d => d.id === sel) ?? null
  const fac = s.devices.filter(d => d.type === 'LCC01-LB')

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 rise">
        <div>
          <p className="eyebrow">Peta &amp; telemetri IoT · LoRaWAN AS923</p>
          <h2 className="serif text-[30px] leading-tight font-medium tracking-tight">Sepuluh TPS pilot, tiga titik timbang hulu, dua gateway.</h2>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Field label="Simulasi">
            <Segmented label="Simulasi telemetri" value={s.live ? 'on' : 'off'} onChange={v => s.setLive(v === 'on')} options={[{ v: 'on', l: 'Berjalan' }, { v: 'off', l: 'Jeda' }]} />
          </Field>
          <Field label="Cakupan gateway">
            <Segmented label="Cakupan" value={cov ? 'on' : 'off'} onChange={v => setCov(v === 'on')} options={[{ v: 'on', l: 'Tampil' }, { v: 'off', l: 'Sembunyi' }]} />
          </Field>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Card className="rise">
          <CardHead eyebrow="Peta sebaran titik pilot" title="Kolom 3D: tinggi = keterisian kontainer" aside={<span className="inline-flex items-center gap-1.5"><Pulse tone={s.live ? 'ok' : 'off'} />{s.live ? 'Waktu simulasi' : 'Dijeda'} <b className="num text-ink">{fmtTime(s.simNow)}</b></span>} />
          <Suspense fallback={<div className="h-[560px] grid place-items-center text-sm text-muted bg-paper" role="status">Menyiapkan peta 3D…</div>}>
            <GeoMap mode="telemetri" kec={s.kec} devices={s.devices} selected={sel} onSelect={setSel} now={s.simNow} coverage={cov} height={560} />
          </Suspense>
          <div className="px-5 pb-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted border-t border-line pt-3">
            <Legend c="var(--color-ok)" t="Sensor isi &lt;60%" /><Legend c="var(--color-warn)" t="60–79%" /><Legend c="var(--color-alert)" t="≥80% (notifikasi)" />
            <Legend c="#fff" ring t="Tanpa data &gt;24 jam" /><Legend c="var(--color-brand)" diamond t="Node timbang LCC01-LB" />
            <span className="basis-full text-[11px] text-faint">Peta: OpenStreetMap, batas kecamatan dari kelurahan OSM, elevasi AWS Terrain Tiles. Posisi titik pilot, TPS3R/PDU, dan gateway adalah asumsi di pusat kelurahan (Bab 4.2.1). Tinggi kolom dilebihkan agar terlihat.</span>
          </div>
        </Card>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 rise">
            <Mini label="Perangkat aktif" v={`${active}/${s.devices.length}`} />
            <Mini label="TPS ≥ 80%" v={String(full)} tone={full ? 'alert' : 'ok'} />
            <Mini label="Peringatan" v={String(s.alerts.length)} tone={s.alerts.length ? 'alert' : 'ok'} />
          </div>
          <Card className="rise">
            <CardHead eyebrow="Gateway LoRaWAN" title="Konektivitas" />
            <ul className="divide-y divide-line">
              {GATEWAYS.map(g => {
                const n = s.devices.filter(d => d.gw === g.id)
                const avg = n.reduce((a, d) => a + d.rssi, 0) / (n.length || 1)
                return (
                  <li key={g.id} className="px-5 py-3 flex items-center gap-3">
                    <Pulse tone="ok" active={s.live} />
                    <div className="flex-1 min-w-0"><p className="text-[13px] font-medium">{g.id} · {g.model}</p><p className="text-xs text-muted truncate">{g.name}, {g.kec}</p></div>
                    <div className="text-right text-xs num"><p>{n.length} node</p><p className="text-muted">RSSI rata-rata {nf(avg, 0)} dBm</p></div>
                  </li>
                )
              })}
            </ul>
            <p className="px-5 pb-3 text-[11px] text-faint">Jumlah gateway skala penuh 5–8 unit, final dari survei RF. Radius cakupan pada peta bersifat ilustrasi.</p>
          </Card>
          <Card className="rise">
            <CardHead eyebrow={detail ? detail.id : 'Detail perangkat'} title={detail ? detail.name : 'Pilih titik pada peta'} />
            {detail ? <><Detail d={detail} now={s.simNow} /><DetailAlerts d={detail} now={s.simNow} /></> : <p className="p-5 text-[13px] text-muted">Klik titik di peta atau baris tabel untuk melihat jarak sensor, DevEUI, tegangan baterai, dan kualitas sinyal.</p>}
          </Card>
        </div>
      </div>

      <Card className="rise overflow-hidden">
        <CardHead eyebrow="Panel kesehatan perangkat" title="Baterai, sinyal, dan status telemetri"
          aside={<>Peringatan otomatis: &gt;24 jam tanpa data, baterai &lt; {BATT_MIN} V, isi ≥ 80%</>} />
        <div tabIndex={0} className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-wash text-xs text-muted text-left">
              <tr>{['Perangkat', 'Kecamatan', 'Isi kontainer', 'Baterai', 'RSSI / SNR', 'Uplink terakhir', 'Gateway', 'Status'].map(h => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map(d => {
                const al = deviceAlerts(d, s.simNow)
                const age = (s.simNow - d.lastSeenAt) / 60000
                const dead = age > STALE_MIN
                return (
                  <tr key={d.id} onClick={() => setSel(d.id)} className={`cursor-pointer hover:bg-wash/60 ${sel === d.id ? 'bg-brand-soft/60' : ''}`}>
                    <td className="px-4 py-2"><p className="font-medium">{d.name}</p><p className="font-mono text-[11px] text-faint">{d.id} · {d.type}</p></td>
                    <td className="px-4 py-2 text-muted">{d.kec}</td>
                    <td className="px-4 py-2 w-40">
                      {d.type === 'LDDS75' ? (
                        <div className="flex items-center gap-2"><div className="flex-1"><Meter value={d.fill} max={100} tone={d.fill >= 80 ? 'alert' : d.fill >= 60 ? 'warn' : 'ok'} marks={[{ at: 80 }]} /></div><span className="num w-9 text-right">{nf(d.fill, 0)}%</span></div>
                      ) : <span className="text-muted num">{nf(((d.weights?.organik ?? 0) + (d.weights?.anorganik ?? 0) + (d.weights?.residu ?? 0)) / 1000, 2)} t ditimbang</span>}
                    </td>
                    <td className={`px-4 py-2 num ${d.battV < BATT_MIN ? 'text-crit font-semibold' : ''}`}>{d.battV.toFixed(2)} V</td>
                    <td className="px-4 py-2 num text-muted">{dead ? '–' : `${d.rssi} dBm / ${d.snr.toFixed(1)} dB`}</td>
                    <td className="px-4 py-2 num text-muted">{ageLabel(age)}</td>
                    <td className="px-4 py-2 font-mono text-xs text-muted">{d.gw}</td>
                    <td className="px-4 py-2">{al.length === 0 ? <Badge tone="ok">Normal</Badge> : <div className="flex flex-wrap gap-1">{al.map(a => <Badge key={a.kind} tone={a.kind === 'senyap' ? 'crit' : a.kind === 'penuh' ? 'alert' : 'warn'}>{a.kind === 'senyap' ? 'Senyap >24 j' : a.kind === 'penuh' ? 'Penuh' : a.kind === 'baterai' ? 'Baterai rendah' : 'Sinyal lemah'}</Badge>)}</div>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <Card className="rise">
          <CardHead eyebrow="Penimbangan hulu · Dragino LCC01-LB" title="Berat per kategori hari ini" aside="kg" />
          <div className="divide-y divide-line">
            {fac.map(f => {
              const w = f.weights!, tot = w.organik + w.anorganik + w.residu
              return (
                <div key={f.id} className="px-5 py-3">
                  <div className="flex justify-between text-[13px]"><span className="font-medium">{f.name}</span><span className="num text-muted">{nf(tot)} kg</span></div>
                  <div className="flex h-2 rounded-full overflow-hidden mt-1.5 bg-wash" role="img" aria-label={`Organik ${w.organik} kg, anorganik ${w.anorganik} kg, residu ${w.residu} kg`}>
                    <span style={{ width: `${(w.organik / tot) * 100}%` }} className="bg-brand" /><span style={{ width: `${(w.anorganik / tot) * 100}%` }} className="bg-warn" /><span style={{ width: `${(w.residu / tot) * 100}%` }} className="bg-faint" />
                  </div>
                  <p className="flex gap-4 text-xs text-muted mt-1.5 num"><span><i className="inline-block w-2 h-2 bg-brand mr-1" />Organik {nf(w.organik)}</span><span><i className="inline-block w-2 h-2 bg-warn mr-1" />Anorganik daur ulang {nf(w.anorganik)}</span><span><i className="inline-block w-2 h-2 bg-faint mr-1" />Residu {nf(w.residu)}</span></p>
                </div>
              )
            })}
          </div>
          <HuluForm />
        </Card>
        <Card className="rise">
          <CardHead eyebrow="Log kejadian" title="Notifikasi dan aktivitas" />
          <ul className="max-h-[360px] overflow-auto divide-y divide-line">
            {s.events.length === 0 && <li className="p-5 text-[13px] text-muted">Belum ada kejadian. Biarkan simulasi berjalan: setiap detik nyata setara satu menit, dan sensor mengirim tiap 20 menit simulasi.</li>}
            {s.events.map(e => (
              <li key={e.id} className="px-5 py-2.5 flex gap-3 text-[13px]">
                <span className="num text-xs text-faint pt-0.5 w-11 shrink-0">{fmtTime(e.at)}</span>
                <span className={e.level === 'alert' ? 'text-alert font-medium' : 'text-ink'}>{e.text}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}

function Legend({ c, t, ring, diamond }: { c: string; t: string; ring?: boolean; diamond?: boolean }) {
  return <span className="inline-flex items-center gap-1.5"><i className={`inline-block w-2.5 h-2.5 ${diamond ? 'rounded-[2px]' : 'rounded-full'}`} style={{ background: c, border: ring ? '2px solid var(--color-faint)' : undefined }} />{t}</span>
}
function Mini({ label, v, tone }: { label: string; v: string; tone?: 'ok' | 'alert' }) {
  return <div className="bg-surface border border-line rounded-md px-4 py-3"><p className="eyebrow">{label}</p><p className={`serif num text-[30px] leading-none mt-1 ${tone === 'alert' ? 'text-alert' : ''}`}>{v}</p></div>
}
function Detail({ d, now }: { d: Device; now: number }) {
  const age = (now - d.lastSeenAt) / 60000
  const dist = distFromFill(d.fill)
  const rows: [string, string][] = [
    ['DevEUI', d.devEui], ['Gateway', d.gw], ['Interval uplink', `${d.intervalMin} menit`],
    ['Tegangan baterai', `${d.battV.toFixed(2)} V`], ['RSSI / SNR', age > STALE_MIN ? 'tidak ada sinyal' : `${d.rssi} dBm / ${d.snr.toFixed(1)} dB`], ['Uplink terakhir', ageLabel(age)],
    ...(d.type === 'LDDS75' ? [['Jarak sensor', `${nf(dist, 1)} cm (±${nf(sensorErr(dist), 1)} cm)`], ['Kalibrasi', 'kosong 140 cm, penuh 30 cm']] as [string, string][] : []),
  ]
  return (
    <dl className="px-5 py-3 text-[13px] divide-y divide-line">
      {rows.map(([a, b]) => <div key={a} className="flex justify-between py-1.5"><dt className="text-muted">{a}</dt><dd className="num font-medium text-right">{b}</dd></div>)}
      </dl>
  )
}
function DetailAlerts({ d, now }: { d: Device; now: number }) {
  return (
    <div className="px-5 pb-3">{deviceAlerts(d, now).map(a => <p key={a.kind} className="py-1 text-alert text-xs font-medium">{a.text}</p>)}</div>
  )
}
function HuluForm() {
  const s = useStore()
  const can = ROLES[s.role].edit.hulu
  const fac = s.devices.filter(d => d.type === 'LCC01-LB')
  const [dev, setDev] = useState(fac[0].id)
  const [kat, setKat] = useState<'organik' | 'anorganik' | 'residu'>('organik')
  const [kg, setKg] = useState('25')
  return (
    <form className="border-t border-line px-5 py-4 grid grid-cols-2 md:grid-cols-4 gap-3 items-end" onSubmit={e => { e.preventDefault(); const v = parseFloat(kg); if (v > 0) s.addHuluKg(dev, kat, v) }}>
      <Field label="Titik timbang"><Select className="w-full" value={dev} disabled={!can} onChange={e => setDev(e.target.value)}>{fac.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></Field>
      <Field label="Kategori"><Select className="w-full" value={kat} disabled={!can} onChange={e => setKat(e.target.value as typeof kat)}><option value="organik">Organik</option><option value="anorganik">Anorganik daur ulang</option><option value="residu">Residu</option></Select></Field>
      <Field label="Berat (kg)"><input className={inputCls} type="number" min="0.1" step="0.1" value={kg} disabled={!can} onChange={e => setKg(e.target.value)} /></Field>
      <Button variant="primary" disabled={!can} type="submit">Catat penimbangan</Button>
      {!can && <p className="col-span-full text-xs text-faint">Input penimbangan hulu hanya untuk Pengelola fasilitas dan Admin. Peran saat ini: {ROLES[s.role].short}.</p>}
    </form>
  )
}
