# Smart Waste Tracking · Kota Malang

Aplikasi kerja untuk memantau aliran sampah dari TPS sampai TPA Supit Urang. Dipakai admin DLH, operator UPT TPA, pengelola TPS3R, petugas angkut, kader, dan warga.

Stack: Vite, React 19, TypeScript, Tailwind CSS 4, MapLibre GL. Peta 3D memakai tile OpenStreetMap (OpenFreeMap) dan elevasi AWS Terrain Tiles tanpa API key, jadi butuh internet saat dijalankan. Data tonase, sensor, dan rit adalah simulasi deterministik.

```bash
npm install
npm run dev                       # pengembangan, http://localhost:5173
npm run build && npm run preview  # versi produksi
```

## Halaman

| Halaman | Untuk | Isi |
|---|---|---|
| Pusat Kendali | Admin, operator, pengelola, pimpinan | Beban TPA, TPS siap angkut, rit hari ini, neraca ringkas, peta 3D, daftar tindakan, rit, dan aktivitas |
| TPS & Sensor | Admin, pengelola | Keterisian tiap TPS, baterai, sinyal, penimbangan hulu, gateway, tombol Kirim truk |
| Rit & Timbangan | Admin, operator | Cocokkan rit armada (scan QR) dengan jembatan timbang, input timbangan manual |
| Laporan | Admin, operator, pengelola, pimpinan | Neraca massa, beban TPA 30 hari, per kecamatan, unduh JSON Satu Data, cetak |
| Pengaturan | Admin | Ambang TPS penuh, baterai, dan senyap yang langsung memengaruhi notifikasi |
| Aplikasi Petugas | Petugas, admin | Catat rit dengan scan QR, mode offline dan sinkron |
| Portal Setoran | Kader, warga, admin | Catat setoran, cek poin dengan ID anonim tanpa NIK |

## Peta Kendali
- Adegan **Operasi** (sensor, truk, rute), **Beban kecamatan** (blok 3D menurut timbulan, ke TPA, atau residu), **Zona TPA** (lahan TPA, jembatan timbang, timbunan naik tiap rit ditimbang).
- Klik truk untuk diikuti kamera. Klik kolom sensor untuk detail dan kirim truk. Klik blok kecamatan untuk memfilter. Pemutar jam memutar ulang rit hari itu.
- **Kirim truk**: truk berangkat dari TPA ke TPS terpilih, TPS dikosongkan saat truk tiba, notifikasi hilang.

## Peran
Pilih di sidebar ("Masuk sebagai"). Tiap peran hanya melihat halaman dan aksi yang boleh ia pakai.

## Catatan data
Angka dasar dari DLH Kota Malang (Satu Data 2024), BPS 2026, dan Kementerian PUPR 2021: 731,29 t/hari timbulan, kapasitas TPA 450 t/hari, 74 TPS, 43 truk, 370 bank sampah. Tonase harian, keterisian sensor, dan titik asal TPS adalah simulasi. Rincian keputusan desain dan sumber peta ada di `DESIGN.md`.
