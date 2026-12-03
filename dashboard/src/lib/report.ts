import { KAPASITAS_TPA, tpaLevel } from './data'
import type { Store } from './store'

type S = Pick<Store, 'day' | 'timbulan' | 'hulu' | 'tpa' | 'selisih' | 'tanpaRitasi' | 'recRows' | 'kecStats'>

/** Data agregat harian untuk Portal Satu Data. Tidak memuat ID truk, plat, atau data warga. */
export function buildReport(s: S) {
  const lv = tpaLevel(s.tpa)
  return {
    dataset: 'neraca-sampah-harian-kota-malang',
    versi: 'prototipe-0.2',
    tanggal: s.day.date.toISOString().slice(0, 10),
    klasifikasi_data: 'agregat (tanpa ID truk, plat, atau data warga)',
    status_data: 'data simulasi, belum diverifikasi DLH',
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
}
export function downloadReport(s: S) {
  const text = JSON.stringify(buildReport(s), null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a'); a.href = url; a.download = `satu-data-neraca-${s.day.date.toISOString().slice(0, 10)}.json`; a.click()
  URL.revokeObjectURL(url)
  return text
}
