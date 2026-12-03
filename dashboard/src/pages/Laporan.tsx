import { useStore } from '../lib/store'
import { Card, CardHead, Button, AnimatedNumber, Badge, levelTone } from '../components/ui'
import { BalanceBar, DayBars, TONE_VAR, useMounted } from '../components/viz'
import { DAYS, HARI, KAPASITAS_TPA, TARGET_RESIDU, tpaLevel } from '../lib/data'
import { downloadReport } from '../lib/report'
import { nf, fmtDate } from '../lib/format'

export default function Laporan() {
  const s = useStore()
  const series = DAYS.map((d, i) => (i === HARI - 1 ? s.tpa : d.tpa))
  const over = series.filter(v => v > KAPASITAS_TPA).length
  const selTon = series[s.dayIdx]
  const lv = tpaLevel(selTon)
  const ke = [...s.kecStats].sort((a, b) => b.tpa - a.tpa)
  const max = Math.max(...ke.map(k => k.tpa))
  const mounted = useMounted(120)

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[1fr_340px] items-start">
        <div className="space-y-5 min-w-0">
          <Card className="page-in overflow-hidden">
            <CardHead eyebrow={fmtDate(s.day.date, true)} title="Ke mana sampah hari ini pergi" />
            <div className="p-5">
              <BalanceBar timbulan={s.timbulan} hulu={s.hulu} tpa={s.tpa} selisih={s.selisih} />
              <p className="mt-4 text-[13.5px] text-muted max-w-2xl">
                Dari <b className="text-ink num">{nf(s.timbulan, 1)} t</b> timbulan, <b className="text-ink num">{nf((s.hulu / s.timbulan) * 100, 0)}%</b> dikurangi di hulu dan <b className="text-ink num">{nf((s.tpa / s.timbulan) * 100, 0)}%</b> masuk TPA. Target residu ke TPA adalah {TARGET_RESIDU}%.
                {s.selisih > 0 && <> Sisanya <b className="text-warn num">{nf(s.selisih, 1)} t</b> belum terlacak: selisih hasil hitung, bukan hasil ukur.</>}
              </p>
            </div>
          </Card>

          <Card className="page-in overflow-hidden">
            <CardHead eyebrow={`${over} dari ${HARI} hari melewati kapasitas`} title="Beban TPA 30 hari"
              aside={<span className="inline-flex items-center gap-2"><Badge tone={levelTone(lv.level)}>{lv.label}</Badge><span className="num">{fmtDate(DAYS[s.dayIdx].date, true)}: {nf(selTon, 1)} t</span></span>} />
            <div className="p-4 overflow-x-auto" tabIndex={0}><DayBars values={series} dates={DAYS.map(d => d.date)} selected={s.dayIdx} onSelect={s.setDayIdx} /></div>
            <ul className="px-5 pb-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted">
              {([['ok', 'Di bawah 405 t'], ['warn', '405 sampai 450 t (siaga)'], ['alert', '450 sampai 495 t (melewati kapasitas)'], ['crit', '495 t ke atas (kritis)']] as const).map(([t, l]) => <li key={t} className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-[3px]" style={{ background: TONE_VAR[t] }} aria-hidden />{l}</li>)}
              <li className="text-faint">Klik batang atau tekan ← → untuk memilih tanggal.</li>
            </ul>
          </Card>

          <Card className="page-in overflow-hidden">
            <CardHead eyebrow="Alokasi per kecamatan adalah simulasi" title="Masuk TPA per kecamatan" />
            <ul className="p-5 space-y-3.5">
              {ke.map((k, i) => (
                <li key={k.kec}>
                  <div className="flex items-baseline justify-between text-[13.5px]"><span className="font-medium">{k.kec}</span><span className="num"><b>{nf(k.tpa, 1)} t</b> <span className="text-muted">· residu {nf(k.residu, 0)}%</span></span></div>
                  <div className="relative h-3 mt-1.5 rounded-full bg-wash overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: mounted ? `${(k.tpa / max) * 100}%` : 0, background: k.residu > 75 ? 'var(--color-alert)' : 'var(--color-brand)', transition: `width 1s ${i * 0.08}s cubic-bezier(.2,.8,.2,1)` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="px-5 pb-4 text-xs text-faint">Batang oranye: residu ke TPA di atas 75% timbulan kecamatan itu. Target kota {TARGET_RESIDU}%.</p>
          </Card>
        </div>

        <div className="space-y-5 xl:sticky xl:top-[88px]">
          <Card className="p-5 page-in">
            <h2 className="text-[13px] font-semibold">Ringkasan hari ini</h2>
            <dl className="mt-3 space-y-3">
              {[['Timbulan', s.timbulan, 't'], ['Dikurangi di hulu', s.hulu, 't'], ['Masuk TPA', s.tpa, 't'], ['Rit ditimbang', s.recRows.length, 'rit']].map(([l, v, u]) => (
                <div key={l as string} className="flex items-baseline justify-between border-b border-line pb-2 last:border-0"><dt className="text-[13px] text-muted">{l}</dt><dd className="serif text-[24px] leading-none"><AnimatedNumber value={v as number} decimals={u === 'rit' ? 0 : 1} /> <span className="text-xs text-muted font-sans">{u}</span></dd></div>
              ))}
            </dl>
          </Card>
          <Card className="p-5 page-in">
            <h2 className="text-[13px] font-semibold">Unduh laporan</h2>
            <p className="text-[13px] text-muted mt-1">Data agregat harian untuk Portal Satu Data Kota Malang. ID truk, plat, dan data warga tidak ikut.</p>
            <div className="mt-3 flex flex-col gap-2">
              <Button variant="primary" onClick={() => { downloadReport(s); s.notify('Laporan JSON diunduh.', 'ok') }}>Unduh JSON harian</Button>
              <Button onClick={() => window.print()}>Cetak atau simpan PDF</Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
