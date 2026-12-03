import { useMemo, useState } from 'react'
import { useStore, ROLES } from '../lib/store'
import { Card, CardHead, Badge, Button, Select, Field, inputCls, Alert, Segmented, AnimatedNumber } from '../components/ui'
import { TRUKS, trukById, tpsById, type RecRow } from '../lib/data'
import { nf, fmtDate } from '../lib/format'

const PAGE = 14

export default function Rekonsiliasi() {
  const s = useStore()
  const can = ROLES[s.role].edit.timbang
  const [filter, setFilter] = useState<'semua' | 'cocok' | 'tanpa-ritasi'>('semua')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)

  const rows = useMemo(() => {
    return s.recRows.filter(r => {
      if (filter !== 'semua' && r.status !== filter) return false
      if (s.kec !== 'Semua') {
        const k = r.tpsAsal ? r.tpsAsal.kec : tpsById(r.tpsId).kec
        if (k !== s.kec) return false
      }
      if (q && !(`${r.truckId} ${r.plate}`.toLowerCase().includes(q.toLowerCase()))) return false
      return true
    }).sort((a, b) => b.time.localeCompare(a.time))
  }, [s.recRows, filter, q, s.kec])
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const cur = Math.min(page, pages - 1)
  const view = rows.slice(cur * PAGE, cur * PAGE + PAGE)

  const totalNeto = s.recRows.reduce((a, r) => a + r.neto, 0)
  const matched = s.recRows.filter(r => r.status === 'cocok').length
  const d3Count = matched + s.day.d3only.length + (s.isToday ? s.d3Added.filter(a => a.synced && a.tujuan !== 'TPA').length : 0)
  const rate = (matched / s.recRows.length) * 100

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-3 stagger">
        <Card tilt className="p-4"><h2 className="text-[13px] font-semibold">Penimbangan hari ini</h2><p className="mt-2 flex items-baseline gap-2"><AnimatedNumber value={s.recRows.length} className="serif text-[44px] leading-none" /><span className="text-sm text-muted">rit · {nf(totalNeto, 1)} t neto</span></p></Card>
        <Card tilt className="p-4"><h2 className="text-[13px] font-semibold">Tertaut ke scan QR</h2><p className="mt-2 flex items-baseline gap-2"><AnimatedNumber value={rate} decimals={1} className="serif text-[44px] leading-none" /><span className="text-sm text-muted">% · {matched} cocok</span></p>
          <div className="h-2 mt-3 rounded-full bg-wash overflow-hidden"><div className="h-full rounded-full bg-leaf bar-w" style={{ width: `${rate}%` }} /></div></Card>
        <Card tilt className={`p-4 ${s.tanpaRitasi > 0 ? 'border-warn/40' : ''}`}><h2 className="text-[13px] font-semibold">Belum bisa ditelusuri</h2><p className="mt-2 flex items-baseline gap-2"><AnimatedNumber value={s.tanpaRitasi} decimals={1} className="serif text-[44px] leading-none text-warn" /><span className="text-sm text-muted">t · {nf((s.tanpaRitasi / totalNeto) * 100, 1)}% tonase TPA</span></p><p className="text-xs text-muted mt-1">{s.recRows.length - matched} rit tanpa scan QR di TPS asal.</p></Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Card className="page-in overflow-hidden">
          <CardHead eyebrow={fmtDate(s.day.date, true)} title="Rit armada dan timbangan TPA" />
          <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-line bg-wash/50">
            <Segmented label="Status" value={filter} onChange={v => { setFilter(v); setPage(0) }} options={[{ v: 'semua', l: 'Semua' }, { v: 'cocok', l: 'Cocok' }, { v: 'tanpa-ritasi', l: 'Tanpa ritasi' }]} />
            <input className={`${inputCls} !w-52`} placeholder="Cari ID truk atau plat…" aria-label="Cari truk" value={q} onChange={e => { setQ(e.target.value); setPage(0) }} />
            <span className="ml-auto text-xs text-muted num">{rows.length} baris</span>
          </div>
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="text-xs text-muted text-left bg-wash"><tr>
                {['Jam', 'ID Truk', 'Plat', 'TPS asal (dari scan QR)', 'Bruto (t)', 'Tara (t)', 'Neto (t)', 'Status', 'Tak terlacak (t)', 'Peta'].map((h, i) => <th key={h} className={`px-3 py-2 font-medium ${i >= 4 && i !== 7 && i !== 9 ? 'text-right' : ''}`}>{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-line">
                {view.map(r => <Row key={r.id} r={r} />)}
                {view.length === 0 && <tr><td colSpan={10} className="p-8 text-center text-muted">Tidak ada baris yang cocok dengan filter.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-5 py-2.5 border-t border-line text-xs text-muted">
            <span>Halaman <span className="num">{cur + 1}/{pages}</span></span>
            <span className="flex gap-2"><Button disabled={cur === 0} onClick={() => setPage(cur - 1)}>Sebelumnya</Button><Button disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Berikutnya</Button></span>
          </div>
          {s.day.d3only.length > 0 && (
            <div className="border-t border-line px-5 py-3">
              <p className="eyebrow mb-2">Ritasi tanpa catatan timbang (D3 saja)</p>
              <ul className="space-y-1.5 text-[13px]">
                {s.day.d3only.map(d => (
                  <li key={d.id} className="flex flex-wrap gap-x-3 items-center">
                    <span className="num text-faint">{d.time}</span><span className="font-medium">{d.truckId}</span><span className="text-muted">{tpsById(d.tpsId).name}</span>
                    <Badge tone={d.tujuan === 'TPA' ? 'alert' : 'neutral'}>→ {d.tujuan}</Badge><span className="text-xs text-muted">{d.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <ManualForm can={can} />
          <Alert tone="neutral" title="Baris tanpa ritasi">
            Truk menimbang di TPA tetapi tidak ada scan QR di TPS asalnya. Minta petugas memindai rit truk yang sama di Aplikasi Petugas, lalu sinkronkan.
          </Alert>
        </div>
      </div>
    </div>
  )
}

function Row({ r }: { r: RecRow }) {
  const st = useStore()
  const go = () => st.sendMapCmd({ type: 'follow-trip', tripId: r.id })
  return (
    <tr className={r.status === 'tanpa-ritasi' ? 'bg-warn-soft/40' : ''}>
      <td className="px-3 py-1.5 num text-muted">{r.time}</td>
      <td className="px-3 py-1.5 font-medium">{r.truckId}{r.manual && <span className="ml-1.5"><Badge tone="brand">manual</Badge></span>}</td>
      <td className="px-3 py-1.5 font-mono text-xs">{r.plate}</td>
      <td className="px-3 py-1.5">{r.tpsAsal ? <>{r.tpsAsal.name} <span className="text-faint text-xs">· {r.tpsAsal.kec}</span></> : <span className="text-faint italic">tidak diketahui</span>}</td>
      <td className="px-3 py-1.5 num text-right text-muted">{nf(r.bruto, 2)}</td>
      <td className="px-3 py-1.5 num text-right text-muted">{nf(r.tara, 2)}</td>
      <td className="px-3 py-1.5 num text-right font-medium">{nf(r.neto, 2)}</td>
      <td className="px-3 py-1.5">{r.status === 'cocok' ? <Badge tone="ok">Cocok</Badge> : <Badge tone="warn">Tanpa ritasi</Badge>}</td>
      <td className={`px-3 py-1.5 num text-right ${r.selisih ? 'text-warn font-semibold' : 'text-faint'}`}>{r.selisih ? nf(r.selisih, 2) : '0,00'}</td>
      <td className="px-3 py-1.5"><button className="chip" onClick={() => go()} aria-label={`Ikuti truk ${r.plate} di peta`}>Lihat</button></td>
    </tr>
  )
}

function ManualForm({ can }: { can: boolean }) {
  const s = useStore()
  const [truck, setTruck] = useState(TRUKS[0].id)
  const [bruto, setBruto] = useState('')
  const [tara, setTara] = useState(String(TRUKS[0].tara))
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const b = parseFloat(bruto), t = parseFloat(tara)
  const neto = b > 0 && t > 0 && b > t ? b - t : null
  return (
    <Card className="page-in">
      <CardHead eyebrow="Input manual · Operator UPT TPA" title="Catat timbangan (cadangan)" />
      <form className="p-5 grid grid-cols-2 gap-3" onSubmit={e => {
        e.preventDefault(); setOk(null)
        if (!s.isToday) { setErr('Input manual hanya untuk hari ini.'); return }
        const m = s.addManual(truck, b, t); setErr(m)
        if (!m) { setOk(`Tersimpan. Neto ${nf(b - t, 2)} ton ditambahkan ke timbangan hari ini.`); setBruto('') }
      }}>
        <div className="col-span-2"><Field label="Truk (master armada)" hint={`Plat: ${trukById(truck).plat}`}>
          <Select className="w-full" value={truck} disabled={!can} onChange={e => { setTruck(e.target.value); setTara(String(trukById(e.target.value).tara)) }}>
            {TRUKS.map(x => <option key={x.id} value={x.id}>{x.id} · {x.plat}</option>)}
          </Select></Field></div>
        <Field label="Bruto (ton)"><input className={inputCls} inputMode="decimal" type="number" step="0.01" value={bruto} disabled={!can} onChange={e => setBruto(e.target.value)} placeholder="mis. 14,20" /></Field>
        <Field label="Tara (ton)"><input className={inputCls} type="number" step="0.01" value={tara} disabled={!can} onChange={e => setTara(e.target.value)} /></Field>
        <div className="col-span-2 flex items-center justify-between bg-wash rounded-sm px-3 py-2"><span className="text-xs text-muted">Neto otomatis</span><span className="num font-semibold">{neto ? `${nf(neto, 2)} ton` : '–'}</span></div>
        <div className="col-span-2"><Button variant="primary" className="w-full" type="submit" disabled={!can}>Simpan timbangan</Button></div>
        {!can && <p className="col-span-2 text-xs text-faint">Hanya Operator TPA dan Admin yang dapat menginput. Peran saat ini: {ROLES[s.role].short}.</p>}
        {err && <p className="col-span-2 text-xs text-crit font-medium" role="alert">{err}</p>}
        {ok && <p className="col-span-2 text-xs text-ok font-medium" role="status">{ok} Beban TPA hari ini kini {nf(s.tpa, 1)} ton.</p>}
      </form>
    </Card>
  )
}
