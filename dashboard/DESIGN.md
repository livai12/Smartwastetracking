# DESIGN.md · Smart Waste Tracking Kota Malang

Design Read: dashboard operasional untuk staf DLH, UPT TPA, dan dosen penguji, bergaya laporan resmi berbahasa Indonesia (kertas hangat, huruf serif untuk judul dan angka), dial ENERGY 1 / RHYTHM 2 / MOTION 1.

Sumber arah: proposal Kelompok 19 (Bab 1-5, 7) dan workbook K19 Modul 3. Filter: skill antislop (mode during), diagram-design, jury.

## Keputusan dan alasannya (R-31)

| Keputusan | Alasan satu baris |
|---|---|
| Latar kertas hangat `#f6f3ec`, kartu putih, garis `#e2ddd0` | Dashboard dipakai membaca angka lama di layar kelas dan cetakan; kertas hangat mengurangi silau dan membedakannya dari abu-abu zinc bawaan. |
| Palet: hijau tua (hulu, aksi utama), terakota (TPA, peringatan), ocher (selisih tak terlacak) | Tiga warna ini adalah tiga bagian neraca massa. Warna selalu berarti aliran atau status, tidak pernah dekorasi. |
| Newsreader (serif) untuk judul dan angka KPI, IBM Plex Sans untuk isi | Angka tonase adalah isi utama, jadi diberi suara laporan publik. Plex Sans punya angka tabular yang rapi untuk tabel. |
| IBM Plex Mono hanya untuk ID perangkat (LDDS75-01, DevEUI, ID warga) | Mono dipakai di tempat karakter harus dibedakan satu per satu, bukan untuk gaya terminal. |
| Label kecil memakai huruf biasa, tanpa kapital dan tracking lebar | Label bertracking lebar adalah tanda slop (R-06) dan sulit dibaca di proyektor. |
| Pita neraca di atas header (hulu : TPA : selisih, lebar mengikuti tonase hari terpilih) | Motif identitas yang diulang dari diagram alir. Berubah mengikuti tanggal dan input operator, jadi membawa data. |
| Garis kiri tebal pada kartu KPI hanya muncul saat status melewati ambang | Garis hanya sah kalau menandai status nyata (R-01). |
| Diagram neraca massa berupa Sankey SVG, pola arsir untuk selisih tak terlacak | Lebar pita sebanding tonase menjawab pertanyaan utama DLH. Arsir menandai angka turunan, bukan hasil ukur. |
| Bukan grid bento. Ringkasan: baris KPI, tren dengan peringatan, diagram lebar penuh, lalu tabel. Tab lain memakai komposisi berbeda | RHYTHM 2: tiap tab dibangun dari isi (peta, tabel rekonsiliasi, ponsel simulasi, diagram rancangan), bukan dari satu templat. |
| Tidak ada testimoni, logo mitra, statistik pemasaran, atau FAQ | Tidak ada bukti nyata untuk itu (R-17, R-18, R-28). |
| Semua angka harian diberi label simulasi; angka dasar bersumber (DLH, BPS, PUPR, ANTARA) | Proposal sendiri menyebut angka antar-sumber berbeda dan tidak dirata-ratakan (R-17, R-38). |
| Tonase TPA 488,5 t ditampilkan sebagai "Peringatan >100%" dan bukan "kritis" | Ambang mengikuti proposal: 90% siaga, 100% peringatan, 110% kritis. |
| Pulsa status hanya 3 putaran, lalu diam | Pulsa menandai perangkat aktif, tidak berputar selamanya (R-19). Mati total saat `prefers-reduced-motion`. |
| Kontrol bergulir horizontal di ponsel (tabel, diagram) dapat difokus keyboard | Diagram tidak diperkecil sampai tak terbaca; pengguna menggesernya. |
| Peran (Bab 7) membatasi tab dan aksi | Matriks pengguna proposal berlaku di seluruh halaman. |

## Penyimpangan dari panduan

- Panduan menyarankan latar `#FAFAFA` dan border `#E4E4E7`. Dipakai versi hangat (`#F6F3EC`, `#E2DDD0`) karena abu-abu netral itu masuk pola "sterile default". Semua teks tetap lolos kontras AA (diperiksa axe-core).
- Stack memakai Vite + React, bukan Next.js, dan komponen ditulis sendiri, bukan shadcn/ui. Alasannya: prototipe statis tanpa server, dan komponen kecil (Card, Badge, Meter, Segmented) cukup. Animated counter ditulis sendiri (`useCountUp`) dan menghormati `prefers-reduced-motion`.
