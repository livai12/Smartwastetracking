import { useState } from 'react'
import { useStore, ROLES } from '../lib/store'
import { Card, CardHead, Badge, Button, Select, Field, inputCls, Pulse, Meter } from '../components/ui'
import { TRUKS, tpsById, POIN_RATE, BATAS_HARIAN, TOTAL_TPS } from '../lib/data'
import { nf, fmtTime } from '../lib/format'

export function Petugas() {
  return (
    <div className="max-w-5xl">
      <div className="grid gap-6 lg:grid-cols-[360px_1fr] items-start">
        <Phone />
        <Card className="p-5 page-in">
          <h2 className="serif text-[22px] font-semibold">Cara petugas memakainya</h2>
          <ol className="mt-3 space-y-3 text-[14px] list-decimal pl-5 marker:text-brand marker:font-semibold">
            <li>Pilih truk, lalu pindai QR di TPS. Notifikasi prioritas muncul untuk TPS yang sudah penuh.</li>
            <li>Pilih tujuan (TPA, TPS3R, atau PDU), tambahkan foto bila perlu, lalu simpan.</li>
            <li>Tanpa sinyal, rit disimpan di ponsel dan dikirim saat tersambung. Aktifkan mode offline di aplikasi untuk mencobanya.</li>
          </ol>
          <p className="text-sm text-muted mt-4">Rit yang tersimpan menautkan truk ke TPS asal, sehingga tonase di jembatan timbang bisa ditelusuri di halaman Rit & Timbangan.</p>
        </Card>
      </div>
    </div>
  )
}

export function Warga() {
  const s = useStore()
  const showKader = s.role === 'admin' || s.role === 'kader'
  return (
    <div className="space-y-4 max-w-4xl">
      {showKader && <KaderForm />}
      <Portal />
    </div>
  )
}

function Phone() {
  const s = useStore()
  const unmatched = s.recRows.filter(x => x.status === 'tanpa-ritasi' && !x.manual).map(x => x.truckId)
  const hints = [...new Set(unmatched)].slice(0, 4)
  const [truck, setTruck] = useState(hints[0] ?? TRUKS[0].id)
  const [scanned, setScanned] = useState<string | null>(null)
  const [tujuan, setTujuan] = useState<'TPA' | 'TPS3R' | 'PDU'>('TPA')
  const [foto, setFoto] = useState(true)
  const [toast, setToast] = useState<string | null>(null)
  const can = ROLES[s.role].edit.rit
  const pilot = s.devices.filter(d => d.type === 'LDDS75' && d.tpsId)
  const prio = pilot.filter(d => d.fill >= 80)
  const queue = s.d3Added.filter(x => !x.synced)

  const save = () => {
    if (!scanned) return
    s.addRit({ truckId: truck, tpsId: scanned, tujuan, foto })
    setToast(s.offline ? 'Disimpan di perangkat. Menunggu sinkron.' : 'Rit tersimpan dan tertaut ke TPS.')
    setScanned(null)
    setTimeout(() => setToast(null), 3200)
  }

  return (
    <div className="page-in mx-auto xl:mx-0">
      <div className="w-[340px] rounded-[34px] border-[10px] border-ink bg-surface overflow-hidden shadow-[0_1px_0_rgba(0,0,0,.04)]" aria-label="Tampilan aplikasi di ponsel petugas">
        <div className="flex items-center justify-between px-5 pt-3 pb-2 text-[11px] bg-wash border-b border-line">
          <span className="num font-medium">{fmtTime(s.simNow)}</span>
          <span className="inline-flex items-center gap-1.5"><Pulse tone={s.offline ? 'warn' : 'ok'} active={!s.offline} />{s.offline ? 'Mode offline' : 'Terhubung'}</span>
        </div>
        <div className="px-4 py-3 border-b border-line">
          <p className="serif text-[18px] font-medium leading-tight">Catat Rit</p>
          <p className="text-[11px] text-muted">Smart Waste Tracking · DLH Kota Malang</p>
        </div>
        <div className="px-4 py-3 space-y-3 h-[470px] overflow-auto text-[13px]">
          {prio.length > 0 && (
            <div className="rounded-sm border border-alert/30 bg-alert-soft px-3 py-2">
              <p className="text-[11px] font-semibold text-alert uppercase tracking-wide">Notifikasi prioritas angkut</p>
              {prio.map(d => <p key={d.id} className="text-xs mt-0.5"><b>{d.name}</b> terisi <span className="num">{nf(d.fill, 0)}%</span></p>)}
            </div>
          )}
          <Field label="ID truk">
            <Select className="w-full" value={truck} disabled={!can} onChange={e => setTruck(e.target.value)}>{TRUKS.map(t => <option key={t.id} value={t.id}>{t.id} · {t.plat}</option>)}</Select>
          </Field>
          {hints.length > 0 && s.isToday && (
            <p className="text-[11px] text-muted">Truk dengan timbangan tanpa ritasi hari ini: {hints.map(h => <button key={h} className="underline underline-offset-2 text-brand mr-1.5" onClick={() => setTruck(h)}>{h}</button>)}</p>
          )}
          {!scanned ? (
            <div>
              <p className="text-xs font-medium text-muted mb-1.5">Pindai QR di TPS</p>
              <ul className="border border-line rounded-sm divide-y divide-line">
                {pilot.map(d => (
                  <li key={d.id} className="flex items-center gap-2 px-2.5 py-1.5">
                    <div className="flex-1 min-w-0"><p className="truncate text-[12px] font-medium">{d.name}</p><p className="text-[11px] text-muted num">{nf(d.fill, 0)}% terisi</p></div>
                    <Button className="!h-7 !px-2 !text-xs" disabled={!can} onClick={() => setScanned(d.tpsId!)} aria-label={`Pindai QR ${d.name}`}>Pindai QR</Button>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-faint mt-1.5">{TOTAL_TPS} TPS kota memiliki label QR laminasi. Daftar ini menampilkan 10 TPS pilot.</p>
            </div>
          ) : (
            <div className="space-y-3 border border-brand/30 bg-brand-soft/50 rounded-sm p-3">
              <div><p className="eyebrow">QR terbaca</p><p className="font-semibold">{tpsById(scanned).name}</p><p className="text-xs text-muted">{tpsById(scanned).kec} · {scanned}</p></div>
              <Field label="Tujuan"><Select className="w-full" value={tujuan} onChange={e => setTujuan(e.target.value as typeof tujuan)}><option>TPA</option><option>TPS3R</option><option>PDU</option></Select></Field>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={foto} onChange={e => setFoto(e.target.checked)} /> Lampirkan foto bukti angkut</label>
              <div className="flex gap-2"><Button variant="primary" className="flex-1" onClick={save}>Simpan rit</Button><Button onClick={() => setScanned(null)}>Batal</Button></div>
            </div>
          )}
          {toast && <p className="text-xs font-medium text-ok bg-ok-soft px-2.5 py-1.5 rounded-sm" role="status">{toast}</p>}
          <div>
            <div className="flex items-center justify-between mb-1.5"><p className="text-xs font-medium text-muted">Rit sesi ini</p><Badge tone={queue.length ? 'warn' : 'neutral'}>{queue.length} antre</Badge></div>
            {s.d3Added.length === 0 ? <p className="text-xs text-faint">Belum ada rit.</p> : (
              <ul className="space-y-1">
                {s.d3Added.slice(0, 6).map(x => (
                  <li key={x.id} className="flex items-center justify-between text-xs border border-line rounded-sm px-2 py-1.5">
                    <span className="min-w-0 truncate"><b>{x.truckId}</b> · {tpsById(x.tpsId).name} → {x.tujuan}</span>
                    <Badge tone={x.synced ? 'ok' : 'warn'}>{x.synced ? 'Terkirim' : 'Menunggu'}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="border-t border-line px-4 py-2.5 bg-wash flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-medium flex-1 cursor-pointer">
            <button role="switch" aria-checked={s.offline} onClick={() => s.setOffline(!s.offline)}
              className={`relative w-9 h-5 rounded-full transition-colors ${s.offline ? 'bg-warn' : 'bg-line-strong'}`} aria-label="Mode offline">
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${s.offline ? 'left-[18px]' : 'left-0.5'}`} />
            </button>Mode offline
          </label>
          <Button className="!h-7 !text-xs" variant="primary" disabled={s.offline || queue.length === 0} onClick={s.syncQueue}>Sinkronkan ({queue.length})</Button>
        </div>
      </div>
      <p className="text-xs text-muted mt-3 max-w-[340px]">Coba: aktifkan <i>offline</i>, simpan rit, lalu matikan offline dan sinkronkan. Rit TPA yang tersinkron menautkan timbangan truk yang sama di tab Rekonsiliasi dan mengosongkan sensor TPS.</p>
    </div>
  )
}

function KaderForm() {
  const s = useStore()
  const [id, setId] = useState(s.warga[0].id)
  const [kat, setKat] = useState<'anorganik' | 'organik'>('anorganik')
  const [kg, setKg] = useState('2.5')
  const [loc, setLoc] = useState('Bank Sampah Klojen')
  const [msg, setMsg] = useState<string | null>(null)
  const can = ROLES[s.role].edit.setoran
  return (
    <Card>
      <CardHead eyebrow="Kader lingkungan / bank sampah" title="Catat setoran sampah terpilah" />
      <form className="p-5 grid grid-cols-2 md:grid-cols-4 gap-3 items-end" onSubmit={e => {
        e.preventDefault(); const r = s.addSetoran(id, kat, parseFloat(kg), loc)
        setMsg(r ? (r.capped ? `+${r.poin} poin (dibatasi ${BATAS_HARIAN} poin per hari per warga).` : `+${r.poin} poin tercatat.`) : 'Isi berat lebih dari 0 kg.')
      }}>
        <Field label="ID anonim warga"><Select className="w-full" value={id} disabled={!can} onChange={e => setId(e.target.value)}>{s.warga.map(w => <option key={w.id}>{w.id}</option>)}</Select></Field>
        <Field label="Kategori"><Select className="w-full" value={kat} disabled={!can} onChange={e => setKat(e.target.value as typeof kat)}><option value="anorganik">Anorganik daur ulang</option><option value="organik">Organik terpilah</option></Select></Field>
        <Field label="Berat (kg)"><input type="number" min="0.1" step="0.1" className={inputCls} value={kg} disabled={!can} onChange={e => setKg(e.target.value)} /></Field>
        <Button variant="primary" type="submit" disabled={!can}>Catat setoran</Button>
        <div className="col-span-full"><Field label="Lokasi"><input className={inputCls} value={loc} disabled={!can} onChange={e => setLoc(e.target.value)} /></Field></div>
        {msg && <p className="col-span-full text-xs text-ok font-medium" role="status">{msg}</p>}
      </form>
    </Card>
  )
}

function Portal() {
  const s = useStore()
  const [input, setInput] = useState(s.warga[0].id)
  const w = s.warga.find(x => x.id === input.trim().toUpperCase())
  const saldo = w?.setoran.reduce((a, x) => a + x.poin, 0) ?? 0
  const kg = w?.setoran.reduce((a, x) => a + x.kg, 0) ?? 0
  return (
    <Card>
      <CardHead eyebrow="Portal cek poin · baca-saja" title="Saldo poin tanpa NIK" aside={<Badge tone="brand">ID anonim</Badge>} />
      <div className="p-5 space-y-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-52"><Field label="ID anonim" hint="Format WRG-XXXX-NN. Tidak meminta nama, NIK, atau nomor telepon.">
            <input className={`${inputCls} font-mono uppercase`} value={input} onChange={e => setInput(e.target.value)} aria-label="ID anonim warga" /></Field></div>
          <div className="flex gap-1.5 flex-wrap pb-5">{s.warga.map(x => <button key={x.id} onClick={() => setInput(x.id)} className="text-[11px] font-mono border border-line-strong rounded-sm px-1.5 py-0.5 hover:bg-wash">{x.id}</button>)}</div>
        </div>
        {w ? (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-3 sm:col-span-1 border border-line rounded-sm px-4 py-3"><p className="eyebrow">Saldo poin</p><p className="serif num text-[44px] leading-none mt-1.5">{nf(saldo)}</p><p className="text-xs text-muted mt-1">non-tunai</p></div>
              <div className="border border-line rounded-sm px-4 py-3"><p className="eyebrow">Total setoran</p><p className="serif num text-[28px] leading-none mt-2">{nf(kg, 1)}<span className="text-sm text-muted ml-1">kg</span></p></div>
              <div className="border border-line rounded-sm px-4 py-3"><p className="eyebrow">Anggota sejak</p><p className="serif text-[24px] leading-none mt-2.5">{w.since}</p></div>
            </div>
            <div tabIndex={0} className="overflow-x-auto border border-line rounded-sm">
              <table className="w-full text-[13px]"><thead className="bg-wash text-xs text-muted text-left"><tr>{['Tanggal', 'Kategori', 'Lokasi', 'Berat', 'Poin'].map((h, i) => <th key={h} className={`px-3 py-2 font-medium ${i > 2 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {w.setoran.map(x => <tr key={x.id}><td className="px-3 py-1.5 num text-muted">{new Date(x.ts).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}</td><td className="px-3 py-1.5">{x.kategori === 'anorganik' ? 'Anorganik daur ulang' : 'Organik terpilah'}</td><td className="px-3 py-1.5 text-muted">{x.lokasi}</td><td className="px-3 py-1.5 num text-right">{nf(x.kg, 1)} kg</td><td className="px-3 py-1.5 num text-right font-semibold text-brand">+{x.poin}</td></tr>)}
                </tbody></table>
            </div>
          </>
        ) : <p className="text-[13px] text-muted border border-dashed border-line-strong rounded-sm p-4">ID tidak ditemukan. Coba salah satu ID contoh di atas.</p>}
        <div className="grid sm:grid-cols-2 gap-3 text-xs text-muted border-t border-line pt-3">
          <div><p className="font-semibold text-ink mb-1">Skema contoh (menunggu penetapan DLH)</p>
            <p className="num">Anorganik {POIN_RATE.anorganik} poin/kg · Organik {POIN_RATE.organik} poin/kg · maks {BATAS_HARIAN} poin/hari/warga.</p>
            <Meter value={Math.min(BATAS_HARIAN, saldo)} max={Math.max(BATAS_HARIAN, saldo)} tone="brand" height={4} /></div>
          <div><p className="font-semibold text-ink mb-1">Privasi</p><p>ID dipseudonimkan, tanpa NIK, sesuai mitigasi Risiko 7 (UU PDP 27/2022). Kebijakan dan anggaran reward ditetapkan DLH sebelum fitur poin diaktifkan.</p></div>
        </div>
      </div>
    </Card>
  )
}
