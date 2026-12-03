# Panduan Stack & Agent Skills: Smart Waste Tracking Kota Malang

Dokumen ini berisi daftar *agent skills* dan *UI libraries* terkurasi untuk membangun prototipe **Smart Waste Tracking: Digitalisasi Pemantauan Aliran Sampah Kota Malang** (Kelompok 19) dengan standar antarmuka editorial yang bersih, akurat secara data operasional, dan bebas elemen generik khas AI (*anti-slop*).

---

## 1. Perintah Instalasi Cepat (Terminal)

Jalankan perintah berikut di direktori proyek **Next.js / React** kamu untuk memasang seluruh *agent skills* dan komponen antarmuka yang direkomendasikan.

### A. Pemasangan Agent Skills (`npx skills`)
```bash
# 1. Penjaga estetika bersih & bebas desain generik AI (Anti-Slop)
npx skills add miqdadbadjuber/anti-slop

# 2. Pembuat diagram arsitektur & aliran neraca massa SVG editorial
npx skills add cathrynlavery/diagram-design

# 3. Sistem audit kualitas UI otomatis berstandar Awwwards (/jury)
npx skills add juliobsz/skills

# 4. Orkestrasi multi-agent, memori, dan subagents untuk proyek besar
npx skills add affaan-m/ecc

# 5. Pembuat video demo peluncuran proyek otomatis (/brag)
npx skills add latent-spaces/brag
```

### B. Pemasangan UI & Motion Components (`shadcn` Registry)
```bash
# Inisialisasi shadcn/ui sebagai fondasi tabel, filter, badge, dan layout
npx shadcn@latest init

# Komponen inti dashboard operasional
npx shadcn@latest add card table badge tabs select button separator progress alert

# Mikro-interaksi angka KPI & animasi halus (Motion Primitives & React Bits)
npx shadcn@latest add "https://motion-primitives.com/c/animated-number.json"
npx shadcn@latest add "https://reactbits.dev/r/CountUp-TS-TW"
```

### C. Inisialisasi Deck Presentasi Kelompok (`open-slide`)
```bash
# Jalankan di folder terpisah atau subfolder /deck untuk slide sidang 1920x1080
npx create-open-slide@latest smart-waste-deck
```

---

## 2. Daftar Lengkap Skill & Perannya di Proyek

### 1. `miqdadbadjuber/anti-slop` — Penjaga Estetika Editorial & Pemerintahan
* **Repositori:** https://github.com/miqdadbadjuber/anti-slop
* **Fungsi Utama:** Menerapkan 40 aturan ketat yang melarang *coding agent* membuat tampilan dashboard AI klise (menghindari *dark mode* neon, gradasi ungu-biru berlebihan, bayangan kartu tebal, dan teks *placeholder* generik).
* **Penerapan pada Proyek:**
  * Mengarahkan desain ke palet **putih bersih (*light editorial*)** layaknya sistem pemantauan resmi Dinas Lingkungan Hidup (DLH) Kota Malang & portal Satu Data.
  * Memastikan hierarki angka metrik utama (seperti tonase harian TPA Supit Urang vs kapasitas rancang 450 ton/hari) terbaca jelas untuk keperluan *screenshot mockup* Bab 6 proposal.

### 2. `cathrynlavery/diagram-design` — Visualisasi Neraca Massa & Arsitektur 4 Lapis
* **Repositori:** https://github.com/cathrynlavery/diagram-design
* **Fungsi Utama:** Menghasilkan 54 jenis diagram arsitektur dan alur data berbasis SVG murni yang tajam dan dapat disesuaikan dengan palet warna proyek (menggantikan diagram Mermaid standar).
* **Penerapan pada Proyek:**
  * **Diagram Neraca Massa Hulu–Hilir:** Memvisualisasikan aliran timbulan sampah Kota Malang ($731,29\text{ ton/hari}$) yang terbagi ke pemilahan hulu (TPS3R, PDU, 370 Bank Sampah), tingkat keterisian 74 TPS, komponen **"selisih tak terlacak"**, hingga tonase masuk TPA Supit Urang ($475\text{–}520\text{ ton/hari}$).
  * **Diagram Arsitektur 4 Lapis & DFD Level 1:** Merender ulang gambar arsitektur *Perangkat (Dragino LCC01-LB & LDDS75) $\rightarrow$ Jaringan (LoRaWAN AS923) $\rightarrow$ Platform (ChirpStack, ThingsBoard CE, PostgreSQL) $\rightarrow$ Aplikasi* ke dalam tab *Arsitektur Sistem* di dashboard.

### 3. `shadcn-ui/ui` — Komponen Operasional & Tabel Rekonsiliasi Data
* **Repositori:** https://github.com/shadcn-ui/ui
* **Fungsi Utama:** Menyediakan komponen antarmuka *open-code* yang aksesibel dan mudah dikustomisasi untuk kebutuhan pengelolaan data kompleks.
* **Penerapan pada Proyek:**
  * **Filter Wilayah:** Dropdown pemfilteran 5 kecamatan Kota Malang (*Kedungkandang, Sukun, Klojen, Blimbing, Lowokwaru*).
  * **Tabel Rekonsiliasi (Proses 4.0):** Menampilkan perbandingan log *scan* QR truk armada (`D3`) dengan catatan berat bruto/neto jembatan timbang TPA Supit Urang (`D4`).
  * **Status Ambang Bertingkat:** Komponen `Badge` dan `Alert` dengan kode warna terukur untuk ambang kapasitas TPA ($90\%$ / $405\text{ ton/hari}$, $100\%$ / $450\text{ ton/hari}$, dan $110\%$) serta peringatan keterisian kontainer TPS ($\ge 80\%$).

### 4. `ibelick/motion-primitives` & `DavidHDev/react-bits` — Indikator KPI Real-Time
* **Repositori:** https://github.com/ibelick/motion-primitives & https://github.com/DavidHDev/react-bits
* **Fungsi Utama:** Menyediakan komponen mikro-interaksi berbasis Motion/Framer Motion dan Tailwind CSS.
* **Penerapan pada Proyek:**
  * **Animated Counter:** Transisi angka halus saat berganti tanggal atau filter kecamatan pada KPI *Timbulan Sampah*, *Reduksi Hulu*, dan *Beban TPA Supit Urang*.
  * **Live Telemetry Pulse:** Indikator status aktif untuk konektivitas *gateway* LoRaWAN (`LPS8N` / `DLOS8N`), tegangan baterai node, serta nilai sinyal `RSSI/SNR`.

### 5. `juliobsz/skills` (`/jury`) — Audit Kualitas Visual & Keterbacaan Otomatis
* **Repositori:** https://github.com/juliobsz/skills
* **Fungsi Utama:** Mengevaluasi hasil antarmuka secara otomatis di browser nyata (Playwright + `axe-core`) untuk memeriksa kontras warna, tata letak responsif, dan kepadatan informasi.
* **Penerapan pada Proyek:**
  * Dijalankan setelah prototipe selesai dirakit menggunakan perintah `/jury` untuk memastikan tidak ada elemen grafik yang bertumpuk pada layar laptop maupun proyektor ruang kelas saat presentasi.

### 6. `affaan-m/ecc` — Manajemen Konteks & Multi-Role Workflow
* **Repositori:** https://github.com/affaan-m/ecc
* **Fungsi Utama:** Sistem *harness* untuk menjaga konsistensi struktur kode dan aturan proyek di seluruh sesi *coding agent*.
* **Penerapan pada Proyek:**
  * Memastikan pembagian hak akses sesuai **Matriks Pengguna (Bab 7 Proposal)** berjalan konsisten di seluruh halaman: *Admin DLH Kota Malang*, *Operator UPT TPA Supit Urang*, *Pengelola KSM/TPS3R*, *Petugas Angkut (QR Scan & Offline Mode)*, dan *Portal Baca-Saja Poin Anonim Warga*.

### 7. `open-slide/open-slide` — Deck Presentasi Sidang Berbasis React
* **Repositori:** https://github.com/open-slide/open-slide
* **Fungsi Utama:** Kerangka kerja presentasi 1920 × 1080 berbasis React dengan *Comment Mode* revisi inline dan ekspor ke HTML, PDF, maupun PPTX.
* **Penerapan pada Proyek:**
  * Menyajikan alur proposal Bab 1–5 (Urgensi TPA Supit Urang, Skor AHP/WDM $4,14$ vs $3,62$ vs $2,28$, Rancangan 4 Lapis) sekaligus menyematkan komponen grafik interaktif langsung dari kode dashboardmu.

### 8. `latent-spaces/brag` (`/brag`) — Video Demo Peluncuran 1 Perintah
* **Repositori:** https://github.com/latent-spaces/brag
* **Fungsi Utama:** Memindai repositori kode secara otomatis dan merender video demonstrasi singkat (`brag.mp4`) beserta narasi suara (Kokoro TTS).
* **Penerapan pada Proyek:**
  * Menghasilkan video demo berdurasi 30–60 detik yang memperlihatkan simulasi notifikasi TPS penuh hingga rekonsiliasi timbangan TPA untuk melengkapi pengumpulan tugas akhir Praktikum Smart City.

---

## 3. Prompt Siap Pakai untuk Coding Agent

Salin dan tempel *prompt* berikut ke dalam **Claude Code / Cursor / Codex** setelah memasang *skills* di atas agar agen langsung membangun dashboard sesuai seluruh spesifikasi proposal Kelompok 19:

```text
Gunakan aturan desain dari skill anti-slop dan diagram-design. Bangun prototipe dashboard web Next.js + TypeScript + Tailwind CSS + shadcn/ui untuk proyek "Smart Waste Tracking: Digitalisasi Pemantauan Aliran Sampah Kota Malang" (Kelompok 19).

Spesifikasi Desain Visual:
- Gunakan tema Light Editorial / Civic Intelligence (latar putih bersih #FAFAFA, permukaan kartu #FFFFFF dengan border tipis 1px #E4E4E7, tipografi sans-serif tegas dengan angka tabular-nums).
- Hindari efek glow, dark mode neon, atau gradasi dekoratif yang tidak perlu.

Struktur Navigasi & Fitur Utama (4 Tab):
1. Ringkasan Eksekutif DLH:
   - KPI Utama: Timbulan Harian (731,29 ton/hari), Reduksi Hulu TPS3R/Bank Sampah (~200 ton/hari), Tonase Masuk TPA Supit Urang (488,5 ton/hari vs Kapasitas Rancang 450 ton/hari - status Peringatan Ambang >100%), dan Rasio Residu (64% menuju target 30%).
   - Visualisasi Diagram Alir Neraca Massa Hulu-Hilir (SVG tajam menggunakan prinsip diagram-design) yang menampilkan aliran dari 5 Kecamatan -> TPS3R/PDU/Bank Sampah -> 74 TPS -> Selisih Tak Terlacak -> TPA Supit Urang.
   - Grafik tren harian 30 hari dengan garis batas kapasitas rancang 450 ton/hari dan garis peringatan dini 90% (405 ton/hari).

2. Peta & Telemetri IoT (LoRaWAN AS923):
   - Filter 5 Kecamatan Kota Malang: Klojen (kepadatan 11.406 jiwa/km²), Lowokwaru, Blimbing, Sukun (lokasi TPA Supit Urang), dan Kedungkandang (5.499 jiwa/km²).
   - Peta interaktif sebaran titik sampel pilot: 10 TPS bersensor ultrasonik Dragino LDDS75 (tampilkan % keterisian kontainer, peringatan >=80%), fasilitas hulu bertimbang Dragino LCC01-LB, dan 2 Gateway LPS8N/DLOS8N.
   - Panel Kesehatan Perangkat: Tegangan baterai node, RSSI/SNR, dan status telemetri (peringatan otomatis jika >24 jam tanpa data).

3. Rekonsiliasi Ritasi & Jembatan Timbang TPA:
   - Tabel perbandingan interaktif antara Log Ritasi Armada hasil scan QR petugas (D3) dengan Data Jembatan Timbang TPA Supit Urang (D4: ID Truk, Plat Nomor, TPS Asal, Berat Bruto, Berat Neto, dan kolom otomatis "Selisih Tak Terlacak").
   - Form simulasi input manual operator UPT TPA dan tombol ekspor JSON untuk Portal Satu Data Kota Malang.

4. Simulasi Aplikasi Lapangan & Portal Warga:
   - Split-view interaktif: (Kiri) Simulator Mobile Petugas Angkut untuk scan QR TPS, input ID truk, dan toggle mode offline; (Kanan) Portal Cek Poin Anonim Warga/Bank Sampah menggunakan ID anonim tanpa NIK.

Gunakan data realistis khas Kota Malang untuk seluruh tabel dan grafik.
```

---

## 4. Alur Kerja Eksekusi yang Disarankan

1. **Inisialisasi & Generasi UI:** Jalankan *prompt* di atas dengan `anti-slop` dan `shadcn/ui` aktif.
2. **Penyempurnaan Diagram:** Minta `diagram-design` membuat komponen SVG khusus untuk **Neraca Massa** dan **Arsitektur 4 Lapis (ChirpStack + ThingsBoard CE)** agar layak masuk ke laporan maupun dashboard.
3. **Audit Visual (`/jury`):** Jalankan `/jury` untuk mengecek kontras warna peringatan ambang dan memastikan tata letak rapi di resolusi `1920x1080` maupun `1366x768`.
4. **Persiapan Presentasi & Demo:** Susun slide di `open-slide` dan rekam video *walkthrough* singkat menggunakan `/brag`.