# DESIGN.md · Smart Waste Tracking Kota Malang

Design Read: dashboard operasional untuk staf DLH, UPT TPA, dan dosen penguji, bergaya laporan resmi berbahasa Indonesia di atas peta 3D nyata (hijau muda dan putih, huruf serif untuk judul dan angka), dial ENERGY 3 / RHYTHM 3 / MOTION 2.

Revisi 2: pemilik meminta unsur 3D, peta dengan API nyata, tampilan lebih hidup, dan palet hijau muda dan putih. Dial naik dari 1/2/1 ke 3/3/2 atas permintaan itu.

Sumber arah: proposal Kelompok 19 (Bab 1-5, 7) dan workbook K19 Modul 3. Filter: skill antislop (mode during), diagram-design, jury.

## Keputusan dan alasannya (R-31)

| Keputusan | Alasan satu baris |
|---|---|
| Palet hijau muda dan putih: latar `#eef8f1`, kartu putih, hijau muda `#6fd49a` untuk isian, hijau `#12794a` untuk teks dan tombol | Permintaan pemilik. Hijau muda hanya untuk isian dan penanda, karena teks hijau muda pada putih gagal kontras (axe menangkap 3,73:1 pada versi awal, lalu diganti `#12794a` dengan 4,63:1). |
| Terakota dan ocher tetap ada, hanya untuk status (TPA melewati ambang, selisih tak terlacak, sensor penuh) | Hijau berarti aman atau aliran hulu. Status bahaya harus berbeda warna dari seluruh dashboard yang hijau, atau tidak terbaca. |
| Peta nyata: MapLibre GL, gaya OpenFreeMap positron diwarnai hijau, medan 3D dari AWS Terrain Tiles, bangunan 3D dari OSM | Tanpa API key, bisa dijalankan siapa saja dari repositori. Medan Malang berbukit dan 3D memperlihatkan itu. |
| Blok kecamatan di Ringkasan diekstrusi menurut metrik (timbulan, ke TPA, residu) | Tinggi adalah data, bukan hiasan. Pembaca langsung melihat kecamatan mana yang terbesar. |
| Di TPA Supit Urang: kolom berwarna = tonase masuk, cincin tipis = kapasitas rancang 450 t | Kolom yang menembus cincin menjawab pertanyaan utama proposal (melewati kapasitas atau tidak) tanpa membaca angka. |
| Di Telemetri: kolom 3D per sensor, tinggi = % keterisian, warna = status, cakupan gateway sebagai lingkaran | Keterisian kontainer secara alami berupa tinggi. Skala dilebihkan agar terlihat, dan itu ditulis di legenda. |
| Kartu KPI miring mengikuti kursor (maks 3,5 derajat), nonaktif di layar sentuh dan saat `prefers-reduced-motion` | Memberi kedalaman pada empat angka utama tanpa menggerakkan seluruh halaman. |
| Peta dimuat lazy (bundel terpisah) dan punya status memuat, error dengan tombol muat ulang, serta watchdog 25 detik | R-27. Tanpa internet, seluruh data dan tabel tetap berjalan. |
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

## Sumber data peta

- Tile dasar dan bangunan: OpenFreeMap (data OpenStreetMap, ODbL). Medan: Mapzen/AWS Terrain Tiles.
- Batas kecamatan: gabungan batas kelurahan OSM (Overpass API), Lowokwaru = batas Kota Malang dikurangi empat kecamatan lain karena banyak kelurahannya belum dipetakan. Luas hasil: Kedungkandang 40, Sukun 22, Klojen 9, Blimbing 18, Lowokwaru 22 km².
- Koordinat TPA Supit Urang dan pusat kelurahan acuan: Nominatim OSM. Posisi TPS pilot, TPS3R/PDU sampel, dan gateway tetap asumsi proposal (Bab 4.2.1), diletakkan di pusat kelurahan acuan.
- Seluruh geodata disimpan statis di `src/lib/geo.ts`, jadi aplikasi tidak memanggil Overpass atau Nominatim saat berjalan.

## Penyimpangan dari panduan

- Palet mengikuti permintaan pemilik (hijau muda dan putih), bukan `#FAFAFA` dan `#E4E4E7` dari panduan.
- Stack memakai Vite + React, bukan Next.js, dan komponen ditulis sendiri, bukan shadcn/ui. Alasannya: prototipe statis tanpa server, dan komponen kecil (Card, Badge, Meter, Segmented) cukup. Animated counter ditulis sendiri (`useCountUp`) dan menghormati `prefers-reduced-motion`.
