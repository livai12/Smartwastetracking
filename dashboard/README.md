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

## Backend

API REST (Hono + PostgreSQL) di `server/`, dipakai frontend lewat `/api`. Bila backend tidak terjangkau, frontend jatuh ke mode lokal (data simulasi di browser) dan sidebar menampilkan "Prototipe · mode lokal".

```bash
npm run api       # API di :8787, penyimpanan di memori kecuali DATABASE_URL diisi
npm run dev       # Vite di :5173, /api diteruskan ke :8787
npm test          # 27 uji API (PGlite, tanpa database eksternal)
```

| Endpoint | Fungsi |
|---|---|
| `POST /api/ingest/chirpstack?event=up` | Terima uplink ChirpStack (header `x-ingest-key`). Validasi DevEUI terhadap master, tolak jarak di luar 0-7500 mm, buang `fCnt` ganda, jangan timpa status dengan uplink yang lebih lama, buat kejadian saat ambang terlewati |
| `GET /api/devices`, `/alerts`, `/events`, `/tasks` | Status perangkat, peringatan hasil rule engine, log kejadian, tugas angkut |
| `POST /api/rit`, `/api/rit/sync` | Ritasi D3, idempoten menurut `id`; sinkron antrean offline dalam satu batch |
| `POST /api/tpa/weighings` | Timbangan jembatan TPA (D4). Otomatis ditautkan ke rit TPA truk yang sama pada hari yang sama |
| `POST /api/hulu/weighings` | Penimbangan hulu |
| `GET /api/balance`, `/api/reports/trend`, `/api/export/satudata` | Neraca massa, tren, ekspor agregat tanpa ID truk, plat, atau data warga |
| `GET/PUT /api/settings` | Ambang TPS penuh, baterai, senyap (PUT hanya admin) |
| `POST /api/dispatch` | Kirim truk ke TPS penuh (admin) |
| `GET /api/warga/:id`, `POST /api/warga/:id/setoran` | Poin insentif, batas 100 poin per hari |

Peran dan izin ada di `server/auth.ts` dan diuji agar sejalan dengan `ROLES` di frontend.

**Batasan yang disengaja untuk PoC**
- Login belum ada. `POST /api/auth/token {role}` menerbitkan token demo per peran, dan bisa dimatikan dengan `DEMO_MODE=false`. Akun dan kata sandi sungguhan belum dibuat.
- Format decoder uplink (`distance` dalam mm, `bat` dalam V, `weights` kg untuk LCC01-LB) adalah asumsi. Proposal menyebut payload LCC01-LB belum diverifikasi.
- Notifikasi hanya tercatat sebagai kejadian. Pengiriman push, WhatsApp, atau email belum dibuat.
- Tanpa `DATABASE_URL`, data hilang saat instance serverless berhenti. Untuk data yang bertahan, isi `DATABASE_URL` dengan PostgreSQL.
- Data awal (30 hari) tetap simulasi dari seed. Tidak ada integrasi nyata dengan jembatan timbang TPA.
