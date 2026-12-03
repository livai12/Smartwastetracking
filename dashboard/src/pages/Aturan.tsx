import { useStore, ROLES } from '../lib/store'
import { Card, CardHead, Button, Badge } from '../components/ui'
import { DEFAULT_THR, KAPASITAS_TPA, deviceAlerts } from '../lib/data'
import { nf } from '../lib/format'

function Row({ can, id, label, hint, value, unit, min, max, step, onChange }: { can: boolean; id: string; label: string; hint: string; value: number; unit: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center py-4 border-b border-line last:border-0">
      <div><label htmlFor={id} className="text-[14px] font-medium">{label}</label><p className="text-xs text-muted mt-0.5 max-w-md">{hint}</p></div>
      <div className="flex items-center gap-3"><input id={id} type="range" className="geo-range w-44" min={min} max={max} step={step} value={value} disabled={!can} onChange={e => onChange(+e.target.value)} />
        <output htmlFor={id} className="serif num text-[26px] leading-none w-[84px] text-right">{nf(value, step < 1 ? 2 : 0)}<span className="text-xs text-muted font-sans"> {unit}</span></output></div>
    </div>
  )
}

export default function Aturan() {
  const s = useStore()
  const can = ROLES[s.role].edit.ambang
  const thr = s.settings
  const changed = thr.fill !== DEFAULT_THR.fill || thr.batt !== DEFAULT_THR.batt || thr.silentH !== DEFAULT_THR.silentH
  const nAlert = s.devices.filter(d => deviceAlerts(d, s.simNow, thr).length > 0).length

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_340px] items-start">
      <Card className="page-in">
        <CardHead eyebrow="Notifikasi otomatis" title="Ambang peringatan" aside={changed ? <Badge tone="warn">Diubah</Badge> : <Badge tone="ok">Bawaan</Badge>} />
        <div className="px-5">
          <Row can={can} id="a-fill" label="TPS dianggap penuh" hint="Notifikasi dan tombol Kirim truk muncul saat keterisian kontainer mencapai angka ini." value={thr.fill} unit="%" min={50} max={95} step={5} onChange={v => s.setSettings({ fill: v })} />
          <Row can={can} id="a-batt" label="Baterai rendah" hint="Node dengan tegangan di bawah angka ini perlu dijadwalkan penggantian baterai." value={thr.batt} unit="V" min={3.0} max={3.6} step={0.05} onChange={v => s.setSettings({ batt: Math.round(v * 100) / 100 })} />
          <Row can={can} id="a-silent" label="Perangkat dianggap senyap" hint="Tidak ada data masuk lebih lama dari ini memicu peringatan telemetri." value={thr.silentH} unit="jam" min={6} max={72} step={6} onChange={v => s.setSettings({ silentH: v })} />
        </div>
        <div className="px-5 py-4 border-t border-line flex flex-wrap items-center gap-3 justify-between bg-wash/50">
          <p className="text-[13px]" aria-live="polite">Dengan ambang ini, <b className="num text-alert">{nAlert}</b> dari {s.devices.length} perangkat memicu peringatan sekarang.</p>
          <Button disabled={!changed || !can} onClick={() => { s.resetSettings(); s.notify('Ambang dikembalikan ke bawaan.') }}>Kembalikan bawaan</Button>
        </div>
        {!can && <p className="px-5 pb-4 text-xs text-faint">Hanya Admin yang dapat mengubah ambang. Peran saat ini: {ROLES[s.role].short}.</p>}
      </Card>

      <div className="space-y-5">
        <Card className="page-in p-5">
          <h2 className="text-[13px] font-semibold">Beban TPA Supit Urang</h2>
          <dl className="mt-3 space-y-2 text-[13.5px]">
            {[['Kapasitas rancang', `${KAPASITAS_TPA} t/hari`], ['Siaga', `≥ 90% (${nf(KAPASITAS_TPA * 0.9)} t)`], ['Peringatan', `> 100% (${KAPASITAS_TPA} t)`], ['Kritis', `≥ 110% (${nf(KAPASITAS_TPA * 1.1)} t)`]].map(([a, b]) => <div key={a} className="flex justify-between"><dt className="text-muted">{a}</dt><dd className="num font-medium">{b}</dd></div>)}
          </dl>
          <p className="text-xs text-faint mt-3">Tingkat ini tetap sampai ada keputusan UPT TPA.</p>
        </Card>
        <Card className="page-in p-5">
          <h2 className="text-[13px] font-semibold">Tentang data</h2>
          <p className="text-[13px] text-muted mt-1.5 leading-relaxed">Prototipe ini memakai data simulasi: tonase harian, keterisian sensor, dan titik asal TPS (pusat kelurahan). Angka dasar berasal dari DLH Kota Malang (Satu Data 2024), BPS 2026, dan Kementerian PUPR 2021. Peta: OpenStreetMap dan OpenFreeMap. Belum terhubung ke jembatan timbang atau sensor sungguhan.</p>
        </Card>
      </div>
    </div>
  )
}
