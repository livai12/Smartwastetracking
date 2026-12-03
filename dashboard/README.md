# Smart Waste Tracking · Dashboard PoC Kota Malang (Kelompok 19)

Prototipe web untuk proposal *Smart Waste Tracking: Digitalisasi Pemantauan Aliran Sampah Kota Malang*.
Stack: Vite, React 19, TypeScript, Tailwind CSS 4, MapLibre GL. Peta 3D memakai tile OpenStreetMap (OpenFreeMap) dan elevasi AWS Terrain Tiles tanpa API key, jadi butuh koneksi internet saat dijalankan. Data tonase, sensor, dan ritasi adalah simulasi deterministik.

```bash
npm install
npm run dev        # pengembangan
npm run build && npm run preview   # versi produksi
```

## Tab

| Tab | Isi | Kebutuhan proposal |
|---|---|---|
| 01 Ringkasan Eksekutif | Peta 3D kecamatan dan kolom TPA, KPI, tren 30 hari dengan ambang 90/100/110%, diagram neraca massa, tabel kecamatan, catatan angka antar-sumber | FR4, FR5 |
| 02 Peta & Telemetri | Peta 3D nyata Kota Malang (kolom sensor, cakupan gateway), 10 sensor LDDS75, 3 node LCC01-LB, 2 gateway, kesehatan perangkat, simulasi uplink | FR1, FR2, NF2-NF4 |
| 03 Rekonsiliasi | Tabel D3 vs D4, selisih tak terlacak, input manual operator, ekspor JSON agregat | FR3, FR4 |
| 04 Lapangan & Portal Warga | Simulator ponsel petugas (QR, offline, sinkron), form kader, portal poin ID anonim | FR6, FR7 |
| 05 Rancangan | Arsitektur 4 lapis, DFD level 1, AHP/WDM interaktif, jejak kebutuhan, risiko, Mendelow, peran, jadwal | Bab 5 dan 7 |

Peran (Bab 7) dipilih di header dan membatasi tab serta aksi.

## Keterkaitan antar-tab
- Input manual operator menambah tonase hari ini, sehingga KPI, status ambang, dan diagram neraca berubah.
- Rit TPA dari simulator ponsel yang tersinkron menautkan timbangan truk yang sama di tab Rekonsiliasi dan mengosongkan sensor TPS.
- Penimbangan hulu menambah reduksi hulu.

## Catatan data
Angka dasar dari proposal/workbook: 731,29 t/hari, kapasitas 450 t/hari, 74 TPS, 43 truk, 370 bank sampah, kepadatan kecamatan (BPS), skor WDM 4,14/3,62/2,28.
Disimulasikan: tonase harian, nama titik pilot, alokasi per kecamatan, status perangkat, skema poin. Rancangan belum disetujui Pemkot atau DLH.
