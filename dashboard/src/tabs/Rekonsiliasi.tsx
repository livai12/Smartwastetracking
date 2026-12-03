import { useMemo, useState } from 'react'
import { useStore, ROLES } from '../lib/store'
import { Card, CardHead, Badge, Button, Select, Field, inputCls, Alert, Segmented } from '../components/ui'
import { TRUKS, trukById, tpsById, KECS, KAPASITAS_TPA, tpaLevel, DAYS, type RecRow } from '../lib/data'
import { nf, fmtDate } from '../lib/format'

const PAGE = 14

export default function Rekonsiliasi() {
  const s = useStore()
  const can = ROLES[s.role].edit.timbang
  const [filter, setFilter] = useState<'semua' | 'cocok' | 'tanpa-ritasi'>('semua')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [json, setJson] = useState<string | null>(null)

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

  const buildJson = () => {
    const lv = tpaLevel(s.tpa)
    const payload = {
      dataset: 'neraca-sampah-harian-kota-malang',
      versi: 'poc-0.1',
      tanggal: s.day.date.toISOString().slice(0, 10),
      klasifikasi_data: 'agregat (tanpa ID truk, plat, atau data warga)',
      status_data: 'simulasi PoC akademik, belum diverifikasi DLH',
      kapasitas_rancang_tpa_ton: KAPASITAS_TPA,
      timbulan_ton: +s.timbulan.toFixed(2),
      reduksi_hulu_ton: +s.hulu.toFixed(2),
      masuk_tpa_ton: +s.tpa.toFixed(2),
      beban_tpa_persen: +lv.pct.toFixed(1),
      status_ambang: lv.label,
      selisih_tak_terlacak_neraca_ton: +Math.max(0, s.selisih).toFixed(2),
      tonase_tpa_tanpa_ritasi_ton: +s.tanpaRitasi.toFixed(2),
      rasio_residu_persen: +((s.tpa / s.timbulan) * 100).toFixed(1),
      jumlah_penimbangan: s.recRows.length,
      per_kecamatan: s.kecStats.map(k => ({ kecamatan: k.kec, timbulan_ton: +k.timbulan.toFixed(2), reduksi_hulu_ton: +k.hulu.toFixed(2), masuk_tpa_ton: +k.tpa.toFixed(2) })),
    }
    return JSON.stringify(payload, null, 2)
  }
  const doExport = () => {
    const text = buildJson(); setJson(text)
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `satu-data-neraca-${s.day.date.toISOString().slice(0, 10)}.json`; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <div className="rise">
        <p className="eyebrow">Proses 4.0 · Rekonsiliasi ritasi (D3) dan jembatan timbang (D4)</p>
        <h2 className="serif text-[30px] leading-tight font-medium tracking-tight max-w-3xl">
          {nf(s.tanpaRitasi, 1)} ton di timbangan belum bisa ditelusuri ke TPS asalnya.
        </h2>
        <p className="text-muted text-[13px] mt-1">{fmtDate(s.day.date, true)} · tonase TPA {nf(s.tpa, 1)} ton dari {s.recRows.length} penimbangan.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 rise">
        {[
          ['Penimbangan D4', nf(s.recRows.length), `${nf(totalNeto, 1)} ton neto`],
          ['Ritasi tercatat D3', nf(d3Count), 'scan QR + ID truk'],
          ['Tingkat kecocokan', `${nf(rate, 1)}%`, `${matched} cocok · ${s.recRows.length - matched} tanpa ritasi`],
          ['Selisih tak terlacak', `${nf(s.tanpaRitasi, 1)} t`, `${nf((s.tanpaRitasi / totalNeto) * 100, 1)}% tonase TPA`],
        ].map(([a, b, c], i) => (
          <Card key={a} className="px-5 py-4"><p className="eyebrow">{a}</p><p className={`serif num text-[34px] leading-none mt-1.5 ${i === 3 ? 'text-warn' : ''}`}>{b}</p><p className="text-xs text-muted mt-1.5">{c}</p></Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Card className="rise overflow-hidden">
          <CardHead eyebrow="Tabel rekonsiliasi interaktif" title="Log ritasi armada vs riwayat timbangan TPA" />
          <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-line bg-wash/50">
            <Segmented label="Status" value={filter} onChange={v => { setFilter(v); setPage(0) }} options={[{ v: 'semua', l: 'Semua' }, { v: 'cocok', l: 'Cocok' }, { v: 'tanpa-ritasi', l: 'Tanpa ritasi' }]} />
            <input className={`${inputCls} !w-52`} placeholder="Cari ID truk atau plat…" aria-label="Cari truk" value={q} onChange={e => { setQ(e.target.value); setPage(0) }} />
            <Select aria-label="Kecamatan" value={s.kec} onChange={e => { s.setKec(e.target.value as typeof s.kec); setPage(0) }}><option>Semua</option>{KECS.map(k => <option key={k}>{k}</option>)}</Select>
            <span className="ml-auto text-xs text-muted num">{rows.length} baris</span>
          </div>
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="text-xs text-muted text-left bg-wash"><tr>
                {['Jam', 'ID Truk', 'Plat', 'TPS asal (D3)', 'Bruto (t)', 'Tara (t)', 'Neto (t)', 'Status', 'Selisih tak terlacak (t)'].map((h, i) => <th key={h} className={`px-3 py-2 font-medium ${i >= 4 && i !== 7 ? 'text-right' : ''}`}>{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-line">
                {view.map(r => <Row key={r.id} r={r} />)}
                {view.length === 0 && <tr><td colSpan={9} className="p-8 text-center text-muted">Tidak ada baris yang cocok dengan filter.</td></tr>}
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
          <Card className="rise">
            <CardHead eyebrow="Ekspor · Portal Satu Data" title="JSON agregat" />
            <div className="p-5 space-y-3 text-[13px]">
              <p className="text-muted">Hanya data agregat sesuai klasifikasi data. ID truk, plat, dan data warga tidak ikut diekspor.</p>
              <div className="flex gap-2"><Button variant="primary" onClick={doExport}>Unduh JSON</Button><Button onClick={() => setJson(json ? null : buildJson())}>{json ? 'Tutup pratinjau' : 'Pratinjau'}</Button></div>
              {json && <pre className="bg-wash border border-line rounded-sm p-3 text-[11px] leading-relaxed font-mono overflow-auto max-h-72">{json}</pre>}
            </div>
          </Card>
          <Alert tone="neutral" title="Cara membaca">
            Baris <b>tanpa ritasi</b> berarti truk menimbang di TPA tetapi tidak ada scan QR di TPS yang tertaut. Tonasenya dihitung sebagai selisih tak terlacak. Hubungkan lewat tab <i>Lapangan</i>: scan ritasi truk yang sama lalu sinkronkan.
          </Alert>
        </div>
      </div>
      <p className="text-xs text-faint">Tren {DAYS.length} hari tersedia di tab Ringkasan. Tabel ini mengikuti tanggal yang dipilih di bilah atas.</p>
    </div>
  )
}

function Row({ r }: { r: RecRow }) {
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
    <Card className="rise">
      <CardHead eyebrow="Input manual · Operator UPT TPA" title="Catat timbangan (cadangan)" />
      <form className="p-5 grid grid-cols-2 gap-3" onSubmit={e => {
        e.preventDefault(); setOk(null)
        if (!s.isToday) { setErr('Input manual hanya untuk hari ini.'); return }
        const m = s.addManual(truck, b, t); setErr(m)
        if (!m) { setOk(`Tersimpan. Neto ${nf(b - t, 2)} ton ditambahkan ke D4.`); setBruto('') }
      }}>
        <div className="col-span-2"><Field label="Truk (master armada)" hint={`Plat: ${trukById(truck).plat}`}>
          <Select className="w-full" value={truck} disabled={!can} onChange={e => { setTruck(e.target.value); setTara(String(trukById(e.target.value).tara)) }}>
            {TRUKS.map(x => <option key={x.id} value={x.id}>{x.id} · {x.plat}</option>)}
          </Select></Field></div>
        <Field label="Bruto (ton)"><input className={inputCls} inputMode="decimal" type="number" step="0.01" value={bruto} disabled={!can} onChange={e => setBruto(e.target.value)} placeholder="mis. 14,20" /></Field>
        <Field label="Tara (ton)"><input className={inputCls} type="number" step="0.01" value={tara} disabled={!can} onChange={e => setTara(e.target.value)} /></Field>
        <div className="col-span-2 flex items-center justify-between bg-wash rounded-sm px-3 py-2"><span className="text-xs text-muted">Neto otomatis</span><span className="num font-semibold">{neto ? `${nf(neto, 2)} ton` : '–'}</span></div>
        <div className="col-span-2"><Button variant="primary" className="w-full" type="submit" disabled={!can}>Simpan ke D4</Button></div>
        {!can && <p className="col-span-2 text-xs text-faint">Hanya Operator TPA dan Admin yang dapat menginput. Peran saat ini: {ROLES[s.role].short}.</p>}
        {err && <p className="col-span-2 text-xs text-crit font-medium" role="alert">{err}</p>}
        {ok && <p className="col-span-2 text-xs text-ok font-medium" role="status">{ok} Beban TPA hari ini kini {nf(s.tpa, 1)} ton.</p>}
      </form>
    </Card>
  )
}
