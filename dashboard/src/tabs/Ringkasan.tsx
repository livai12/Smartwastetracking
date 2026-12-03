import { lazy, Suspense, useState } from 'react'
import { useStore, ROLES } from '../lib/store'
import { Card, CardHead, Badge, AnimatedNumber, Meter, levelTone, Alert, Button, Segmented, cn } from '../components/ui'
import { METRIC_META, type Metric } from '../lib/mapmeta'
import { TrendChart, MassBalance } from '../components/charts'
import { DAYS, HARI, KAPASITAS_TPA, AMBANG_90, AMBANG_110, TARGET_RESIDU, BASELINE_RESIDU, PENDUDUK, tpaLevel, KEC_INFO } from '../lib/data'
import { nf, fmtDate } from '../lib/format'

const GeoMap = lazy(() => import('../components/GeoMap'))

export default function Ringkasan() {
  const [metric, setMetric] = useState<Metric>('timbulan')
  const s = useStore()
  const { tpa, hulu, timbulan, selisih, dayIdx, day, isToday, kec } = s
  const lv = tpaLevel(tpa)
  const residu = (tpa / timbulan) * 100
  const series = DAYS.map((d, i) => (i === HARI - 1 ? s.tpa : d.tpa))
  const kecRow = kec !== 'Semua' ? s.kecStats.find(k => k.kec === kec) : null
  const hariLampaui = series.filter(v => v > KAPASITAS_TPA).length
  const alertCount = s.alerts.length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 rise">
        <div>
          <p className="eyebrow">Ringkasan eksekutif DLH · {fmtDate(day.date, true)}</p>
          <h2 className="serif text-[30px] leading-tight font-medium tracking-tight max-w-3xl">
            {lv.level === 'normal'
              ? 'Beban TPA Supit Urang masih di bawah ambang siaga.'
              : `Beban TPA Supit Urang ${nf(lv.pct, 0)}% dari kapasitas rancang, ${lv.level === 'kritis' ? 'melewati ambang 110%' : lv.level === 'lampaui' ? 'melewati ambang 100%' : 'mendekati ambang 100%'}.`}
          </h2>
        </div>
        {!isToday && <Button onClick={() => s.setDayIdx(HARI - 1)}>Kembali ke hari ini</Button>}
      </div>


      {/* Peta 3D: tinggi blok = nilai metrik per kecamatan, kolom TPA = tonase masuk terhadap cangkang kapasitas 450 t */}
      <Card className="rise overflow-hidden shadow-lift">
        <div className="relative">
          <Suspense fallback={<div className="h-[520px] grid place-items-center text-sm text-muted bg-paper" role="status">Menyiapkan peta 3D…</div>}>
            <GeoMap mode="ringkasan" kec={kec} stats={s.kecStats} metric={metric} tpa={tpa} height={540} />
          </Suspense>
          <div className="lg:absolute lg:top-3 lg:left-3 lg:w-[272px] bg-surface/95 lg:rounded-md lg:shadow-lift border-t lg:border border-line z-10">
            <div className="px-4 pt-3 pb-2">
              <p className="eyebrow">Tinggi blok kecamatan menunjukkan</p>
              <div className="mt-1.5"><Segmented label="Metrik peta" value={metric} onChange={setMetric} options={(Object.keys(METRIC_META) as Metric[]).map(m => ({ v: m, l: METRIC_META[m].label }))} /></div>
            </div>
            <ul className="px-2 pb-2">
              {[...s.kecStats].sort((a, b) => b[metric] - a[metric]).map(k => {
                const max = Math.max(...s.kecStats.map(x => x[metric]))
                const on = kec === k.kec
                return (
                  <li key={k.kec}>
                    <button onClick={() => s.setKec(on ? 'Semua' : k.kec)} aria-pressed={on}
                      className={cn('w-full text-left rounded-sm px-2 py-1.5 transition-colors hover:bg-wash', on && 'bg-brand-soft')}>
                      <span className="flex items-baseline justify-between text-[13px]"><span className="font-medium">{k.kec}</span><span className="num">{nf(k[metric], metric === 'residu' ? 0 : 1)} {METRIC_META[metric].unit}</span></span>
                      <span className="block h-1.5 mt-1 rounded-full bg-wash overflow-hidden"><span className="block h-full rounded-full bg-leaf transition-[width] duration-500" style={{ width: `${(k[metric] / max) * 100}%` }} /></span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="px-4 pb-3 text-[11px] text-faint leading-snug">Kolom di TPA Supit Urang: tinggi = tonase masuk hari ini, cangkang putih = kapasitas rancang 450 t. Alokasi per kecamatan adalah simulasi.</p>
          </div>
        </div>
      </Card>

      {/* KPI */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Kpi eyebrow="Timbulan harian" unit="ton/hari" value={timbulan} dec={2}
          foot={<>Setara <span className="num">{nf((timbulan * 1000) / PENDUDUK, 2)}</span> kg/jiwa/hari (BPS {nf(PENDUDUK)} jiwa). Sumber: DLH, Satu Data 2024.</>} />
        <Kpi eyebrow="Reduksi hulu" unit="ton/hari" value={hulu} dec={1}
          badge={<Badge tone="brand">{nf((hulu / timbulan) * 100, 1)}% timbulan</Badge>}
          foot="TPS3R, PDU, dan bank sampah (370 unit). Rujukan Wali Kota, Sep 2025: sekitar 200 ton/hari." />
        <Kpi eyebrow="Masuk TPA Supit Urang" unit="ton/hari" value={tpa} dec={1} accent={lv.level}
          badge={<Badge tone={levelTone(lv.level)}>{lv.label}</Badge>}
          foot={
            <>
              <Meter value={tpa} max={AMBANG_110 * 1.1} tone={levelTone(lv.level)} marks={[{ at: AMBANG_90 }, { at: KAPASITAS_TPA }, { at: AMBANG_110 }]} />
              <span className="flex justify-between num text-[11px] text-faint mt-1"><span>90% · 405</span><span>100% · 450</span><span>110% · 495</span></span>
              {kecRow && <span className="block mt-1.5">Kontribusi {kec}: <b className="num text-ink">{nf(kecRow.tpa, 1)} t</b> ({nf((kecRow.tpa / tpa) * 100, 1)}%)</span>}
            </>
          } />
        <Kpi eyebrow="Rasio residu ke TPA" unit="% timbulan" value={residu} dec={1}
          badge={<Badge tone="warn">target {TARGET_RESIDU}%</Badge>}
          foot={
            <>
              <Meter value={residu} max={100} tone={residu > 50 ? 'alert' : 'ok'} marks={[{ at: TARGET_RESIDU }]} />
              <span className="block mt-1">Baseline laporan DLH {BASELINE_RESIDU}%. Angka di sini dihitung dari tonase jembatan timbang ÷ timbulan.</span>
            </>
          } />
      </div>

      {/* Tren + peringatan */}
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card className="rise">
          <CardHead eyebrow="Tren 30 hari · klik titik untuk memilih tanggal" title="Tonase harian masuk TPA terhadap ambang bertingkat"
            aside={<span className="num">{hariLampaui} dari 30 hari di atas 450 t</span>} />
          <div className="p-4"><TrendChart values={series} dates={DAYS.map(d => d.date)} selected={dayIdx} onSelect={s.setDayIdx} /></div>
          <p className="px-5 pb-4 text-xs text-muted">Ambang bersifat konfigurasi awal dan dikalibrasi saat pilot bersama DLH (Bab 4.3.1). Ringkasan harian dipakai untuk mencegah <i>alert fatigue</i>.</p>
        </Card>

        <Card className="rise">
          <CardHead eyebrow="Peringatan aktif" title="Perlu tindak lanjut" aside={<Badge tone={alertCount || lv.level !== 'normal' ? 'alert' : 'ok'}>{alertCount + (lv.level !== 'normal' ? 1 : 0) + (s.tanpaRitasi > 0 ? 1 : 0)}</Badge>} />
          <ul className="divide-y divide-line">
            {lv.level !== 'normal' && (
              <li className="px-5 py-3"><Badge tone={levelTone(lv.level)}>TPA</Badge>
                <p className="mt-1 text-[13px]">Tonase {nf(tpa, 1)} ton = {nf(lv.pct, 0)}% kapasitas rancang ({lv.label}).</p></li>
            )}
            {s.tanpaRitasi > 0 && (
              <li className="px-5 py-3"><Badge tone="warn">Rekonsiliasi</Badge>
                <p className="mt-1 text-[13px]">{nf(s.tanpaRitasi, 1)} ton di jembatan timbang belum terhubung ke ritasi QR (D3).</p>
                {ROLES[s.role].tabs.includes('rekonsiliasi') && <button className="text-xs text-brand underline underline-offset-2 mt-1" onClick={() => s.setTab('rekonsiliasi')}>Buka rekonsiliasi</button>}</li>
            )}
            {s.alerts.slice(0, 4).map((a, i) => (
              <li key={i} className="px-5 py-3">
                <Badge tone={a.kind === 'penuh' ? 'alert' : a.kind === 'senyap' ? 'crit' : 'warn'}>{a.kind === 'penuh' ? 'TPS ≥80%' : a.kind === 'senyap' ? 'Telemetri senyap' : a.kind === 'baterai' ? 'Baterai' : 'Sinyal'}</Badge>
                <p className="mt-1 text-[13px]"><b>{a.name}</b>. {a.text}.</p>
              </li>
            ))}
            {alertCount > 4 && <li className="px-5 py-2 text-xs text-muted">+{alertCount - 4} peringatan perangkat lain di tab Peta &amp; Telemetri.</li>}
          </ul>
        </Card>
      </div>

      {/* Neraca massa */}
      <Card className="rise">
        <CardHead eyebrow="Diagram neraca massa hulu–hilir" title="Dari lima kecamatan ke TPA Supit Urang"
          aside={kec !== 'Semua' ? <>Menyorot <b className="text-ink">{kec}</b></> : 'Lebar pita sebanding tonase'} />
        <div className="p-4"><MassBalance kecs={s.kecStats} tpa={tpa} hulu={hulu} highlight={kec} /></div>
        <div className="px-5 pb-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted border-t border-line pt-3">
          <span><b className="text-ink">Selisih tak terlacak (neraca)</b> = timbulan − reduksi hulu − tonase TPA = <b className="num text-ink">{nf(Math.max(0, selisih), 1)} ton</b>.</span>
          <span>Definisi final disepakati dengan DLH sebelum pilot (Risiko 6).</span>
        </div>
        {selisih < 0 && <div className="px-5 pb-4"><Alert tone="crit" title="Neraca tidak seimbang">Tonase TPA melebihi sisa timbulan setelah reduksi hulu. Periksa input manual jembatan timbang.</Alert></div>}
      </Card>

      {/* Kecamatan + catatan sumber */}
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr] items-start">
        <Card className="rise overflow-hidden">
          <CardHead eyebrow="Per kecamatan" title="Timbulan, reduksi hulu, dan kontribusi ke TPA" aside="Alokasi simulasi" />
          <div tabIndex={0} className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="text-left text-xs text-muted bg-wash">
                <tr>{['Kecamatan', 'Kepadatan', 'Timbulan (t)', 'Hulu (t)', 'Ke TPA (t)', 'Residu'].map((h, i) => <th key={h} className={`px-4 py-2 font-medium ${i > 0 ? 'text-right' : ''}`}>{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line num">
                {s.kecStats.map(k => (
                  <tr key={k.kec} className={kec === k.kec ? 'bg-brand-soft/60' : 'hover:bg-wash/60 cursor-pointer'} onClick={() => s.setKec(kec === k.kec ? 'Semua' : k.kec)}>
                    <td className="px-4 py-2 font-medium font-sans">{k.kec}{k.kec === 'Sukun' && <span className="ml-1.5 text-[11px] text-faint font-normal">lokasi TPA</span>}</td>
                    <td className="px-4 py-2 text-right text-muted">{KEC_INFO[k.kec].density ? nf(KEC_INFO[k.kec].density!) : '–'}</td>
                    <td className="px-4 py-2 text-right">{nf(k.timbulan, 1)}</td>
                    <td className="px-4 py-2 text-right">{nf(k.hulu, 1)}</td>
                    <td className="px-4 py-2 text-right">{nf(k.tpa, 1)}</td>
                    <td className="px-4 py-2 text-right"><span className={k.residu > 75 ? 'text-alert font-semibold' : ''}>{nf(k.residu, 0)}%</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-5 py-3 text-xs text-muted border-t border-line">Klik baris untuk menyorot kecamatan di seluruh dashboard. Kepadatan: BPS KDA 2026 (jiwa/km²).</p>
        </Card>

        <Card className="rise">
          <CardHead eyebrow="Integritas data" title="Angka antar-sumber tidak dirata-ratakan" />
          <div className="p-5 text-[13px] space-y-3">
            <p className="text-muted">Proposal memperlakukan setiap angka sebagai pengukuran berbeda sumber, periode, dan definisi. Dashboard menampilkan keduanya dan menandai asalnya.</p>
            <dl className="divide-y divide-line border-y border-line">
              {[
                ['Timbulan 2024', '731,29 t/hari', 'DLH, Satu Data'],
                ['Masuk TPA, pantau 2025', '≈475 t/hari (64,69%)', 'Pemkot Malang 2026'],
                ['Masuk TPA, Nov 2025', '514–520 t/hari', 'DLH via JatimTIMES'],
                ['Dikelola hulu, Sep 2025', '≈200 t; >500 t ke TPA', 'Wali Kota via Kompas'],
                ['Kapasitas rancang TPA', '450 t/hari', 'Kementerian PUPR 2021'],
              ].map(([a, b, c]) => (
                <div key={a} className="flex justify-between gap-3 py-1.5">
                  <dt className="text-muted">{a}</dt>
                  <dd className="text-right num"><span className="font-medium">{b}</span><br /><span className="text-[11px] text-faint font-sans">{c}</span></dd>
                </div>
              ))}
            </dl>
            <Alert tone="warn" title="Status rancangan">Prototipe PoC akademik. Angka harian pada layar ini adalah simulasi; belum disetujui Pemkot atau DLH Kota Malang.</Alert>
          </div>
        </Card>
      </div>
    </div>
  )
}

function Kpi({ eyebrow, unit, value, dec, badge, foot, accent }: {
  eyebrow: string; unit: string; value: number; dec: number; badge?: React.ReactNode; foot: React.ReactNode; accent?: string
}) {
  const bar = accent === 'kritis' ? 'bg-crit' : accent === 'lampaui' ? 'bg-alert' : accent === 'siaga' ? 'bg-warn' : null
  return (
    <Card tilt className="rise relative overflow-hidden">
      {bar && <span aria-hidden className={`absolute left-0 top-0 h-full w-[3px] ${bar}`} />}
      <div className="px-5 pt-4 pb-4">
        <div className="flex items-center justify-between gap-2 min-h-6">
          <p className="eyebrow">{eyebrow}</p>{badge}
        </div>
        <p className="mt-2 flex items-baseline gap-2">
          <AnimatedNumber value={value} decimals={dec} className="serif text-[44px] leading-none font-medium tracking-tight" />
          <span className="text-xs text-muted">{unit}</span>
        </p>
        <div className="mt-3 text-xs text-muted leading-relaxed">{foot}</div>
      </div>
    </Card>
  )
}
