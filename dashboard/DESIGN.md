# DESIGN.md · Smart Waste Tracking Kota Malang

Aplikasi kerja untuk admin DLH, operator UPT TPA Supit Urang, pengelola TPS3R, petugas angkut, kader, dan warga. Bukan materi presentasi: tidak ada diagram arsitektur, AHP, atau jadwal proyek di dalamnya.

Design Read: pusat kendali operasional untuk staf pemerintah, bahasa visual hijau muda dan putih dengan peta 3D nyata sebagai pusatnya. Dial ENERGY 3 / RHYTHM 2 / MOTION 3. Gerak banyak karena diminta pemilik, dengan jeda global (tombol "Animasi" di sidebar) dan mati otomatis saat `prefers-reduced-motion`.

## Struktur dan alasannya

| Keputusan | Alasan satu baris |
|---|---|
| Sidebar per peran, bukan tab atas | Admin berpindah antar tugas, bukan antar slide. Tiap peran hanya melihat halaman yang boleh ia pakai. |
| Pusat Kendali: 4 ringkasan, peta 3D, daftar tindakan | Pertanyaan admin saat membuka aplikasi: ada yang perlu saya lakukan sekarang? Jawabannya harus muat di satu layar. |
| Daftar "Perlu tindakan" dengan tombol yang bekerja (Kirim truk, Lihat di peta, Tinjau rit) | Notifikasi tanpa aksi hanya menambah beban. Setiap baris berakhir pada satu tindakan. |
| Grafik berat dipindah ke Laporan dan diganti bentuk yang cepat dibaca | Sankey dan tabel padat diganti bar neraca tiga segmen, 30 batang berwarna menurut status, dan bar per kecamatan. |
| Gauge beban TPA dengan tanda 405, 450, 495 t | Angka 109% harus terbaca dalam satu detik tanpa memahami ambang. |
| Tangki TPS dengan isi bergelombang | Keterisian adalah level cairan secara alami. Garis putus-putus menandai ambang yang diatur admin. |
| Peta 3D nyata (MapLibre, OpenStreetMap, medan AWS) | Admin perlu tahu di mana TPS, truk, dan TPA berada di kota yang berbukit. |
| Adegan Operasi, Beban kecamatan, Zona TPA | Satu peta, tiga pertanyaan: apa yang bergerak, kecamatan mana yang besar, apa yang terjadi di TPA. |
| Truk 3D bergerak di jalan nyata (rute OSRM) dari baris timbang hari terpilih | Setiap truk adalah satu rit di data. Pemutar jam memungkinkan operator meninjau hari yang berjalan. |
| Truk tugas angkut (Kirim truk) berangkat dari TPA ke TPS, TPS kosong saat truk tiba | Menutup siklus: sensor memberi tahu, admin bertindak, hasilnya terlihat di peta dan di angka. |
| Klik truk untuk diikuti kamera, klik blok kecamatan untuk memfilter, orbit di Zona TPA | Interaksi langsung di 3D menggantikan menu. Tombol "Ikuti truk" dan semua kontrol punya jalur keyboard. |
| Ambang TPS penuh, baterai, dan senyap bisa diubah admin | Proposal menyebut ambang harus dapat dikonfigurasi. Perubahan langsung mengubah jumlah notifikasi. |
| Palet: latar `#eef8f1`, hijau muda `#6fd49a` untuk isian, hijau `#12794a` untuk teks dan tombol | Hijau muda gagal kontras sebagai teks (axe: 3,73:1), jadi dipakai hanya untuk isian. Teks memakai hijau tua (4,63:1). |
| Terakota dan ocher hanya untuk status | Di aplikasi yang serba hijau, bahaya harus punya warna sendiri. |
| Animasi: gauge menggambar busur, bar tumbuh bertahap, count-up angka, gelombang tangki, lonceng bergoyang saat ada peringatan baru, toast, transisi halaman | Tiap animasi menandai perubahan nyata atau memberi umpan balik atas aksi. Gelombang tangki dan pulsa dapat dihentikan lewat tombol Animasi. |
| Kartu ringkasan miring mengikuti kursor (maks 3,5 derajat) | Kedalaman pada empat angka utama. Mati di layar sentuh dan saat gerak dikurangi. |
| Tanpa FAQ, testimoni, logo mitra, atau statistik pemasaran | Tidak ada bukti nyata untuk semua itu. |
| Label "Prototipe · data simulasi" tetap di sidebar | Tonase harian, sensor, dan titik asal TPS adalah simulasi. Harus jujur (R-38). |

## Sumber data peta

- Tile dasar dan bangunan 3D: OpenFreeMap (data OpenStreetMap, ODbL). Medan: Mapzen/AWS Terrain Tiles.
- Batas kecamatan: gabungan batas kelurahan OSM, dengan Lowokwaru = batas kota dikurangi empat kecamatan lain.
- Rute: OSRM (jalan OSM) dari pusat kelurahan acuan ke TPA, dihitung sekali dan disimpan statis di `src/lib/routes.ts`. Titik asal TPS, posisi TPS pilot, TPS3R/PDU, gateway, dan jembatan timbang adalah asumsi.
- Bentuk lahan TPA: OSM way 1311332172.
- Aplikasi tidak memanggil Overpass, Nominatim, atau OSRM saat berjalan. Hanya tile peta dan elevasi yang diambil dari jaringan.

## Penyimpangan dari panduan awal

- Palet mengikuti permintaan pemilik (hijau muda dan putih).
- Stack Vite + React dan komponen buatan sendiri, bukan Next.js dan shadcn/ui: aplikasi statis tanpa server, komponen kecil cukup.
