import { useState } from 'react'
import { useStore, ROLES, type TabId, type Role } from '../lib/store'
import { Card, CardHead, Badge, Segmented, Button } from '../components/ui'
import { Arsitektur, Dfd } from './Arsitektur'
import { nf } from '../lib/format'

type Sub = 'arsitektur' | 'dfd' | 'keputusan' | 'kebutuhan' | 'risiko' | 'pemangku'

export default function Rancangan() {
  const [sub, setSub] = useState<Sub>('arsitektur')
  return (
    <div className="space-y-5">
      <div className="rise">
        <p className="eyebrow">Dasar rancangan · Modul 1–3 dan Bab 1–7 proposal</p>
        <h2 className="serif text-[30px] leading-tight font-medium tracking-tight max-w-3xl">Setiap layar di prototipe ini dapat dilacak ke kebutuhan, arsitektur, dan risiko pada proposal.</h2>
      </div>
      <Segmented<Sub> label="Bagian rancangan" value={sub} onChange={setSub} options={[
        { v: 'arsitektur', l: 'Arsitektur 4 lapis' }, { v: 'dfd', l: 'DFD level 1' }, { v: 'keputusan', l: 'AHP & WDM' },
        { v: 'kebutuhan', l: 'Jejak kebutuhan' }, { v: 'risiko', l: 'Risiko & mitigasi' }, { v: 'pemangku', l: 'Pemangku, peran, jadwal' }]} />
      <div className="rise" key={sub}>
        {sub === 'arsitektur' && <Arsitektur />}
        {sub === 'dfd' && <Dfd />}
        {sub === 'keputusan' && <Keputusan />}
        {sub === 'kebutuhan' && <Kebutuhan />}
        {sub === 'risiko' && <Risiko />}
        {sub === 'pemangku' && <Pemangku />}
      </div>
    </div>
  )
}

/* ---------------------------------- AHP / WDM ---------------------------------- */
const KRIT = [
  { n: 'Biaya', w: 0.28, s: [4, 3, 3], d: 'Capex perangkat dan opex berulang. Alt A tanpa langganan seluler per node.' },
  { n: 'Konsumsi daya', w: 0.18, s: [5, 4, 2], d: 'Kemandirian baterai di TPS tanpa listrik tetap. ESP32 butuh daya tetap.' },
  { n: 'Reliabilitas', w: 0.30, s: [4, 4, 2], d: 'Ketahanan IP65/66, akurasi, stabilitas transmisi. Modul rakitan rentan uap sampah.' },
  { n: 'Kemudahan implementasi', w: 0.14, s: [3, 4, 2], d: 'Komponen siap pakai dan kesesuaian SDM. Alt A perlu gateway dan server.' },
  { n: 'Skalabilitas', w: 0.10, s: [5, 3, 2], d: 'Ekspansi ke 74 TPS dan 370 bank sampah, serta kedaulatan data di Pemkot.' },
]
const ALT = [
  { k: 'A', n: 'LoRaWAN berbaterai + ChirpStack + ThingsBoard CE', c: 'var(--color-brand)' },
  { k: 'B', n: 'NB-IoT + platform Antares (Telkom)', c: '#71717a' },
  { k: 'C', n: 'ESP32 Wi-Fi/4G + ThingsBoard CE (MQTT)', c: '#a1a1aa' },
]
function Keputusan() {
  const [w, setW] = useState(KRIT.map(k => k.w))
  const tot = w.reduce((a, b) => a + b, 0)
  const norm = w.map(x => x / tot)
  const score = ALT.map((_, j) => KRIT.reduce((a, k, i) => a + norm[i] * k.s[j], 0))
  const best = score.indexOf(Math.max(...score))
  const changed = w.some((x, i) => Math.abs(x - KRIT[i].w) > 1e-9)
  return (
    <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
      <Card>
        <CardHead eyebrow="Weighted Decision Matrix · skala skor 1–5" title="Bobot AHP × skor alternatif" aside={<>CR AHP = <b className="num text-ink">1,8%</b> (&lt; 10%)</>} />
        <div tabIndex={0} className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-wash text-xs text-muted text-left"><tr><th className="px-4 py-2 font-medium">Kriteria</th><th className="px-3 py-2 font-medium w-56">Bobot (geser untuk uji sensitivitas)</th>{ALT.map(a => <th key={a.k} className="px-3 py-2 font-medium text-center">Alt {a.k}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {KRIT.map((k, i) => (
                <tr key={k.n}>
                  <td className="px-4 py-2"><p className="font-medium">{k.n}</p><p className="text-[11px] text-muted max-w-xs">{k.d}</p></td>
                  <td className="px-3 py-2"><div className="flex items-center gap-2"><input type="range" min="0.02" max="0.6" step="0.01" value={w[i]} onChange={e => setW(w.map((x, j) => (j === i ? +e.target.value : x)))} className="flex-1 accent-[var(--color-brand)]" aria-label={`Bobot ${k.n}`} /><span className="num w-11 text-right">{nf(norm[i], 2)}</span></div></td>
                  {k.s.map((v, j) => <td key={j} className="px-3 py-2 text-center num">{v}</td>)}
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-ink"><tr><td className="px-4 py-2.5 font-semibold" colSpan={2}>Skor akhir WDM {changed && <span className="text-xs text-muted font-normal">(bobot dinormalisasi ulang)</span>}</td>
              {score.map((v, j) => <td key={j} className={`px-3 py-2.5 text-center num serif text-[22px] ${j === best ? 'text-brand font-semibold' : 'text-muted'}`}>{nf(v, 2)}</td>)}</tr></tfoot>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-line flex items-center justify-between text-xs text-muted">
          <span>{changed ? `Peringkat 1: Alternatif ${ALT[best].k}.` : 'Bobot asli proposal: A 4,14 · B 3,62 · C 2,28.'}</span>
          <Button disabled={!changed} onClick={() => setW(KRIT.map(k => k.w))}>Kembalikan bobot proposal</Button>
        </div>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHead eyebrow="Peringkat" title="Skor akhir" />
          <div className="p-5 space-y-3">
            {ALT.map((a, j) => (
              <div key={a.k}>
                <div className="flex justify-between text-[13px]"><span><b>Alt {a.k}</b> <span className="text-muted">{a.n}</span></span><span className="num font-semibold">{nf(score[j], 2)}</span></div>
                <div className="h-2.5 bg-wash rounded-sm mt-1"><div className="h-full rounded-sm transition-all duration-500" style={{ width: `${(score[j] / 5) * 100}%`, background: j === best ? 'var(--color-brand)' : a.c }} /></div>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHead eyebrow="Keputusan" title="Alternatif A terpilih" />
          <div className="p-5 text-[13px] space-y-2 text-muted">
            <p><b className="text-ink">Alasan:</b> node berbaterai cocok untuk TPS tanpa listrik, tanpa biaya SIM per node, data dikuasai Pemkot.</p>
            <p><b className="text-ink">Trade-off:</b> Pemkot memasang dan merawat 5–8 gateway dan server sendiri.</p>
            <p><b className="text-ink">Syarat kelayakan:</b> varian AS923 LCC01-LB dikonfirmasi, frekuensi diverifikasi ke Komdigi, survei RF dilakukan.</p>
          </div>
        </Card>
      </div>
    </div>
  )
}

/* ------------------------------ Jejak kebutuhan ------------------------------ */
const REQ: { id: string; t: string; p: 'M' | 'P'; tab?: TabId; where: string }[] = [
  { id: 'FR1', t: 'Catat berat sampah hulu per kategori (organik, anorganik daur ulang, residu) dengan stempel waktu dan ID lokasi.', p: 'M', tab: 'telemetri', where: 'Panel penimbangan hulu (LCC01-LB)' },
  { id: 'FR2', t: 'Pantau tingkat isi TPS (%) dan kirim notifikasi ke petugas saat isi ≥ 80%.', p: 'M', tab: 'telemetri', where: 'Peta sensor, tabel kesehatan, notifikasi di ponsel petugas' },
  { id: 'FR3', t: 'Terima tonase jembatan timbang per truk ≤ 15 menit; input manual bila integrasi belum ada.', p: 'M', tab: 'rekonsiliasi', where: 'Tabel D4 dan form input manual' },
  { id: 'FR4', t: 'Dashboard neraca hulu–hilir, ekspor CSV/PDF dan API ke Satu Data.', p: 'M', tab: 'ringkasan', where: 'Ringkasan, diagram neraca, ekspor JSON agregat (CSV/PDF dirancang, belum dibuat)' },
  { id: 'FR5', t: 'Peringatan bila tonase TPA > 450 t/hari atau mencapai 90% (405 t).', p: 'M', tab: 'ringkasan', where: 'KPI beban TPA, grafik tren, panel peringatan' },
  { id: 'FR6', t: 'Petugas mencatat rit dengan memindai QR di TPS: waktu, TPS asal, truk, tujuan, foto bukti.', p: 'M', tab: 'lapangan', where: 'Simulator ponsel petugas, mode offline' },
  { id: 'FR7', t: 'Hitung poin insentif dari berat setoran terpilah, saldo per ID.', p: 'P', tab: 'lapangan', where: 'Form kader dan portal warga' },
  { id: 'FR8', t: 'Akun berbasis peran dengan log audit untuk setiap perubahan data.', p: 'M', where: 'Pemilih peran di header, log kejadian di tab Telemetri' },
  { id: 'NF1', t: 'Ketersediaan platform ≥ 99,5% per bulan (downtime ≤ 3,6 jam).', p: 'M', where: 'Rancangan infrastruktur; belum dapat diukur di prototipe' },
  { id: 'NF2', t: 'Kebaruan data: timbang ≤ 15 menit, level TPS ≤ 30 menit pada ≥ 95% pengukuran.', p: 'M', tab: 'telemetri', where: 'Interval uplink 15/20 menit pada simulasi telemetri' },
  { id: 'NF3', t: 'Akurasi: timbang ±0,5% FSD; level ≤ 2 cm untuk jarak ≤ 3 m.', p: 'M', tab: 'telemetri', where: 'Detail perangkat menampilkan jarak dan galat sensor' },
  { id: 'NF4', t: 'Umur baterai ≥ 3 tahun pada interval 15–30 menit, enklosur ≥ IP65.', p: 'M', tab: 'telemetri', where: 'Tegangan baterai dan peringatan < 3,3 V' },
  { id: 'NF5', t: 'TLS ≥ 1.2, kunci unik per perangkat, RBAC, backup harian ≥ 30 hari.', p: 'M', where: 'RBAC dan ID anonim diperagakan; TLS dan backup adalah rancangan' },
]
function Kebutuhan() {
  const s = useStore()
  const done = REQ.filter(r => r.tab).length
  return (
    <Card className="overflow-hidden">
      <CardHead eyebrow="Matriks keterlacakan" title="Kebutuhan fungsional dan nonfungsional → layar prototipe" aside={<span className="num">{done} dari {REQ.length} diperagakan langsung</span>} />
      <div tabIndex={0} className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-wash text-xs text-muted text-left"><tr><th className="px-4 py-2 font-medium">ID</th><th className="px-3 py-2 font-medium">Kebutuhan</th><th className="px-3 py-2 font-medium">Prioritas</th><th className="px-3 py-2 font-medium">Diperagakan di prototipe</th><th className="px-3 py-2" /></tr></thead>
          <tbody className="divide-y divide-line">
            {REQ.map(r => {
              const allowed = r.tab && ROLES[s.role].tabs.includes(r.tab)
              return (
                <tr key={r.id}>
                  <td className="px-4 py-2 font-mono text-xs font-semibold">{r.id}</td>
                  <td className="px-3 py-2 max-w-xl">{r.t}</td>
                  <td className="px-3 py-2"><Badge tone={r.p === 'M' ? 'brand' : 'neutral'}>{r.p === 'M' ? 'Mandatory' : 'Pendukung'}</Badge></td>
                  <td className="px-3 py-2 text-muted max-w-xs">{r.where}</td>
                  <td className="px-3 py-2 text-right">{r.tab && <Button className="!h-7 !text-xs" disabled={!allowed} onClick={() => s.setTab(r.tab!)} title={allowed ? '' : 'Peran saat ini tidak punya akses'}>Buka</Button>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

/* ----------------------------------- Risiko ----------------------------------- */
const RISK = [
  { n: 1, r: 'Sinyal LoRaWAN tidak stabil di titik TPS', d: 'Telemetri tingkat isi hilang atau terlambat; peringatan TPS penuh tidak muncul.', m: 'Survei RSSI/SNR, gateway di gedung tinggi dengan listrik cadangan, peringatan tanpa data >24 jam, input manual cadangan.', p: 'P1.0 · E2', demo: 'Node Buring senyap 27 jam di tab Telemetri' },
  { n: 2, r: 'Pembacaan sensor ultrasonik tidak akurat', d: 'Persentase isi salah, peringatan palsu atau terlewat.', m: 'Kalibrasi kosong/setengah/penuh, filter median, silang dengan ritasi D3, sensor tegak lurus, cek zona buta.', p: 'E2', demo: 'Kalibrasi 140 cm / 30 cm dan galat ±cm pada detail perangkat' },
  { n: 3, r: 'Node rusak, baterai habis, atau dicuri', d: 'Titik pantau hilang, biaya penggantian.', m: 'Level baterai dalam payload, enklosur terkunci dipasang tinggi, DevEUI di D1, pemeriksaan bulanan.', p: 'E2 · D1', demo: 'Bunulrejo 3,22 V memicu "Baterai rendah"' },
  { n: 4, r: 'Scan QR dan ID truk gagal', d: 'Ritasi tidak tertaut ke TPS asal; neraca bias.', m: 'QR laminasi, mode offline, geofence cadangan, pelatihan dan SOP, audit sampel mingguan.', p: 'P2.0 · E3', demo: 'Simulator ponsel dengan antrean offline dan sinkronisasi' },
  { n: 5, r: 'Data jembatan timbang tidak sinkron', d: 'Residu TPA tidak bisa dicocokkan dengan ritasi; kepercayaan dashboard turun.', m: 'Ekspor CSV/API harian, plat dipetakan ke ID armada, rekonsiliasi harian, verifikasi untuk yang tidak cocok.', p: 'P3.0 · E4 · D4', demo: 'Tab Rekonsiliasi dengan status Cocok / Tanpa ritasi' },
  { n: 6, r: 'Ambang peringatan tidak tepat (alert fatigue)', d: 'Peringatan menyala terus atau definisi neraca disengketakan.', m: 'Ambang bertingkat 90/100/110% yang bisa diatur, uji dengan data historis, sepakati definisi selisih, ringkasan harian.', p: 'P4.0 · E5', demo: 'Empat level status pada KPI dan grafik tren' },
  { n: 7, r: 'Kebocoran atau penyalahgunaan data', d: 'Pelanggaran UU PDP 27/2022 dan PP 71/2019.', m: 'OTAA kunci unik, TLS dan RBAC, ID anonim tanpa NIK, data di pusat data lokal, log audit, ekspor hanya agregat.', p: 'P1.0 · P5.0 · P6.0', demo: 'Portal warga ID anonim, JSON agregat, pembatasan peran' },
  { n: 8, r: 'Kecurangan atau kesalahan insentif', d: 'Poin tidak adil, anggaran reward tak terkontrol.', m: 'Verifikasi timbangan terkalibrasi dan kader, batas poin harian, audit sampel, poin non-tunai di awal.', p: 'P5.0 · E1 · D5', demo: 'Batas 100 poin per hari per warga pada form kader' },
]
function Risiko() {
  return (
    <Card className="overflow-hidden">
      <CardHead eyebrow="Tabel T3.2" title="Risiko, dampak, dan mitigasi" />
      <ul className="divide-y divide-line">
        {RISK.map(r => (
          <li key={r.n} className="grid gap-x-6 gap-y-1 px-5 py-4 md:grid-cols-[28px_1fr_1.3fr]">
            <span className="serif num text-[22px] text-faint leading-none">{r.n}</span>
            <div><p className="font-semibold text-[13.5px]">{r.r}</p><p className="text-[13px] text-muted">{r.d}</p><p className="mt-1.5 flex gap-2 items-center flex-wrap"><Badge>{r.p}</Badge><span className="text-xs text-brand">{r.demo}</span></p></div>
            <p className="text-[13px]"><span className="eyebrow block mb-0.5">Mitigasi</span>{r.m}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/* ------------------------- Pemangku, peran, jadwal ------------------------- */
const ACT: { n: string; p: number; i: number; q: 'A' | 'B' | 'C' | 'D'; dx?: number; dy?: number }[] = [
  { n: 'Kepala DLH', p: 5, i: 5, q: 'B', dx: -22, dy: 6 }, { n: 'UPT TPA Supit Urang', p: 4, i: 5, q: 'B', dx: 10, dy: 14 }, { n: 'Pengelola TPS3R', p: 3, i: 5, q: 'B', dx: 4 },
  { n: 'Pj. Wali Kota / Sekda', p: 5, i: 3, q: 'A', dx: -4 }, { n: 'DPRD Komisi C', p: 4, i: 3, q: 'A', dx: -4, dy: 8 }, { n: 'Pelaku usaha', p: 3, i: 4, q: 'A' },
  { n: 'Akademisi UB / UM', p: 2, i: 3, q: 'C' }, { n: 'Kader & bank sampah', p: 2, i: 5, q: 'D', dy: -4 }, { n: 'Warga sekitar TPA', p: 1, i: 5, q: 'D', dx: 4, dy: -14 }, { n: 'Pemulung & pengepul', p: 1, i: 5, q: 'D', dx: 4, dy: 12 },
]
const JADWAL: [string, string][] = [
  ['Studi kebutuhan, wawancara, survei RF', '11......'], ['Desain arsitektur dan kesepakatan data', '11......'], ['Pengadaan perangkat dan server', '.11.....'],
  ['Pengembangan perangkat lunak', '.111....'], ['Instalasi dan kalibrasi', '...11...'], ['Uji coba sistem', '...11...'], ['Operasi pilot dan pelatihan', '....11..'], ['Evaluasi dan keputusan perluasan', '......11'],
]
const MATRIKS: [Role, string, string][] = [
  ['admin', 'B · Manage Closely', 'Memantau neraca, mengatur ambang dan skema poin'],
  ['operator', 'B · Manage Closely', 'Input/ekspor timbangan dan rekonsiliasi'],
  ['pengelola', 'B · Manage Closely', 'Mencatat berat hulu per kategori'],
  ['petugas', 'Pengguna lapangan', 'Scan QR, catat rit, terima notifikasi TPS'],
  ['kader', 'D · Keep Informed', 'Mencatat setoran terpilah dan memberi poin'],
  ['warga', 'Pengguna sekunder', 'Melihat saldo poin dengan ID anonim'],
  ['pimpinan', 'A · Keep Satisfied', 'Dashboard ringkas untuk anggaran dan pengawasan'],
]
function Pemangku() {
  const s = useStore()
  const X = (i: number) => 50 + ((i - 0.5) / 5) * 440, Y = (p: number) => 20 + (1 - (p - 0.5) / 5) * 340
  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Card>
          <CardHead eyebrow="Mendelow's Stakeholder Matrix · Modul 1.4" title="Sepuluh aktor berdasarkan kekuasaan dan kepentingan" />
          <div className="p-3">
            <svg viewBox="0 0 540 410" className="w-full h-auto" role="img" aria-label="Matriks pemangku kepentingan Mendelow">
              {[['A', 'Keep Satisfied', 50, 20, 'var(--color-warn-soft)'], ['B', 'Manage Closely', 270, 20, 'var(--color-brand-soft)'], ['C', 'Monitor', 50, 190, 'var(--color-wash)'], ['D', 'Keep Informed', 270, 190, '#eef1f5']].map(([q, l, x, y, f]) => (
                <g key={q as string}><rect x={x as number} y={y as number} width="220" height="170" fill={f as string} stroke="#fff" strokeWidth="2" />
                  <text x={(x as number) + 10} y={(y as number) + 18} fontSize="10.5" fontWeight="600" fill="var(--color-muted)">{q as string} · {l as string}</text></g>
              ))}
              {ACT.map(a => (
                <g key={a.n} transform={`translate(${X(a.i) + (a.dx ?? 0) - 20},${Y(a.p) + (a.dy ?? 0)})`}>
                  <circle r="5" fill={a.q === 'B' ? 'var(--color-brand)' : 'var(--color-ink)'} /><text x="9" y="4" fontSize="10.5" paintOrder="stroke" stroke="#fff" strokeWidth="2.5">{a.n}</text>
                </g>
              ))}
              <text x="270" y="400" textAnchor="middle" fontSize="11" fill="var(--color-faint)">Kepentingan (interest) →</text>
              <text transform="translate(14,190) rotate(-90)" textAnchor="middle" fontSize="11" fill="var(--color-faint)">Kekuasaan (power) →</text>
            </svg>
          </div>
        </Card>
        <Card className="overflow-hidden">
          <CardHead eyebrow="Matriks pengguna · Bab 7" title="Peran dan hak akses di prototipe" aside="Ganti peran di header" />
          <table className="w-full text-[13px]">
            <thead className="bg-wash text-xs text-muted text-left"><tr><th className="px-4 py-2 font-medium">Pengguna</th><th className="px-3 py-2 font-medium">Mendelow</th><th className="px-3 py-2 font-medium">Hak akses</th></tr></thead>
            <tbody className="divide-y divide-line">
              {MATRIKS.map(([r, q, d]) => (
                <tr key={r} className={s.role === r ? 'bg-brand-soft/60' : ''}>
                  <td className="px-4 py-2"><button className="text-left" onClick={() => s.setRole(r)}><p className="font-medium">{ROLES[r].label}</p><p className="text-[11px] text-muted max-w-[220px]">{d}</p></button></td>
                  <td className="px-3 py-2 text-xs text-muted">{q}</td>
                  <td className="px-3 py-2"><Badge tone={ROLES[r].akses === 'Admin' ? 'brand' : 'neutral'}>{ROLES[r].akses}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
      <Card>
        <CardHead eyebrow="Lingkup waktu · Bab 4.2.3" title="Delapan bulan: pengembangan, implementasi, evaluasi" />
        <div tabIndex={0} className="p-5 overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-[260px_repeat(8,1fr)] text-[11px] text-faint mb-1.5">
              <span />{[...'12345678'].map(b => <span key={b} className="text-center num">B{b}</span>)}
              <span />{[['Pengembangan', 3], ['Implementasi', 3], ['Evaluasi', 2]].map(([t, n]) => <span key={t as string} style={{ gridColumn: `span ${n}` }} className="text-center eyebrow border-t border-line-strong pt-1 mt-1">{t}</span>)}
            </div>
            {JADWAL.map(([t, bar]) => (
              <div key={t} className="grid grid-cols-[260px_repeat(8,1fr)] items-center border-t border-line text-[13px]">
                <span className="py-1.5 pr-2">{t}</span>
                {[...bar].map((c, i) => <span key={i} className="h-full py-1.5 px-px"><span className={`block h-4 ${c === '1' ? 'bg-brand rounded-[2px]' : ''}`} /></span>)}
              </div>
            ))}
          </div>
        </div>
        <div className="px-5 pb-5 flex flex-wrap gap-2 items-center text-xs text-muted">
          <span className="eyebrow mr-2">Pilar Smart City</span>
          <Badge tone="brand">Smart Environment · utama</Badge><Badge>Smart Governance</Badge><Badge>Smart Society</Badge><Badge>Smart Economy</Badge><Badge>Smart Living</Badge>
          <span className="line-through text-faint ml-1">Smart Branding</span>
        </div>
      </Card>
    </div>
  )
}
