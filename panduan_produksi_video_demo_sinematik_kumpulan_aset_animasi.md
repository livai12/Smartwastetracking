,# Blueprint Produksi Video Demo & Kumpulan Aset Animasi
**Proyek: Smart Waste Tracking — Digitalisasi Pemantauan Aliran Sampah Kota Malang (Kelompok 19)**

Dokumen ini merangkum seluruh *agent skills*, mesin *motion graphics*, studio suara AI lokal, dan pustaka komponen animasi dari katalogmu untuk memproduksi **video demonstrasi produk berstandar agensi kreatif** tanpa bergantung pada video generatif AI yang acak (*zero AI-slop*), berjalan 100% akurat mengikuti data proposal Kelompok 19 dan tangkapan layar aplikasi nyata.

---

## 1. Arsitektur Pipeline Produksi Video (Dari Kode ke MP4 1080p/60fps)

| Tahap Produksi | Repo / Skill dari Katalog | Peran Spesifik dalam Video Demo |
| :--- | :--- | :--- |
| **1. Mesin Motion Graphics & Scene** | **`bangtutorial/bang-motion`** (#32) + **`lemomo-ai/lemo-opuscar`** (#5) | Merakit adegan pembuka (*hook*), infografis data Kota Malang ($731,29\text{ ton/hari}$), diagram neraca massa, dan transisi antar-adegan berbasis **HTML/CSS/SVG + koreografi kamera sinematik** (99 gaya film *Opuscar*), lalu merendernya langsung ke **MP4 60fps**. |
| **2. Perekam Layar Dashboard Nyata** | **`CapSoftware/Cap`** (#18) | Merekam interaksi langsung pada dashboard *Smart Waste Tracking* (simulasi peringatan TPS $\ge 80\%$, peta LoRaWAN 5 kecamatan, dan tabel rekonsiliasi jembatan timbang TPA Supit Urang) lengkap dengan **efek *auto-zoom* halus** pada setiap klik kursor. |
| **3. Kompilasi Otomatis 1 Perintah** | **`latent-spaces/brag`** (#57) | Memindai repositori kode dashboardmu secara otomatis untuk menyusun video peluncuran singkat (`brag.mp4`) beserta *copywriting* publikasi, yang dapat dipakai sebagai *teaser* cepat maupun kerangka awal video demo. |
| **4. Narasi Suara & Dubbing Lokal** | **`debpalash/VoiceStudio`** (#19) / **`jamiepine/voicebox`** (#1) + **Kokoro TTS** | Menghasilkan *voiceover* bahasa Indonesia maupun bahasa Inggris yang jernih dan berwibawa secara lokal (berjalan ringan di **RTX 3050 6GB VRAM** tanpa biaya API cloud), lengkap dengan pembuatan *subtitle* otomatis (`.srt`). |
| **5. Varian Konten & Distribusi** | **`hypit-ai/hypit`** (#33) + **`DozenTwelve/Papermorph`** (#44) | Mengubah video utama 16:9 menjadi varian rasio vertikal 9:16 (*Reels/Shorts* untuk media sosial proyek) serta versi modul interaktif web (*scroll story* bernarasi) bila diperlukan untuk pameran karya. |

---

## 2. Kumpulan Aset Animasi Siap Pakai (Untuk Ditanam di Adegan Video)

Agar video demo terlihat sangat matang (*well-prepared*) dan memiliki aset visual yang hidup, gunakan komponen animasi berikut di dalam adegan HTML/React yang akan direkam:

### A. Latar Belakang & Atmosfer 3D
* **`tengbao/vanta` (#52 — `Vanta.NET` / `Vanta.TOPOLOGY`):** Digunakan sebagai latar belakang 3D interaktif pada *Scene 1 (Problem & Hook)* untuk memvisualisasikan jaringan sensor nirkabel LoRaWAN AS923 yang menghubungkan 5 kecamatan di Kota Malang.
* **`ruucm/shadergradient` (#13):** Digunakan pada adegan transisi *title card* dengan aliran warna *emerald-slate* yang elegan dan responsif.

### B. Tipografi Kinetik & Angka Data Proposal
* **`DavidHDev/react-bits` (#53):**
  * `SplitText` & `BlurText`: Animasi kemunculan judul *"Smart Waste Tracking: Kota Malang"* dan subjudul setiap pergantian bab.
  * `CountUp`: Menganimasikan angka-angka kunci proposal secara dramatis: **`731,29` ton/hari** (timbulan sampah), **`450` ton/hari** (kapasitas rancang TPA Supit Urang), **`475–520` ton/hari** (beban aktual), hingga skor keputusan AHP **`4,14`**.
  * `SpotlightCard` & `TiltedCard`: Menampilkan spesifikasi perangkat keras (`Dragino LCC01-LB`, `Dragino LDDS75`, dan `Gateway LPS8N/DLOS8N`) dengan efek kilau cahaya terukur saat disorot.
* **`ibelick/motion-primitives` (#49):**
  * `MorphingDialog` & `TextEffect`: Transisi halus saat memperbesar kartu metrik kecamatan Klojen ($11.406\text{ jiwa/km}^2$) hingga Kedungkandang ($5.499\text{ jiwa/km}^2$).

### C. Koreografi Kamera, Jalur Sinyal & Diagram Vektor
* **`greensock/GSAP` (#51 — `ScrollTrigger`, `DrawSVG`, `MorphSVG`):** Menganimasikan garis lintasan paket data LoRaWAN dari titik TPS menuju Gateway dan TPA Supit Urang, serta merakit grafik perbandingan skor **AHP & WDM** ($4,14$ LoRaWAN vs $3,62$ NB-IoT vs $2,28$ Wi-Fi/4G).
* **`cathrynlavery/diagram-design` (#55):** Menyediakan aset diagram **Arsitektur 4 Lapis (Perangkat $\rightarrow$ Jaringan $\rightarrow$ Platform $\rightarrow$ Aplikasi)** dan **DFD Level 1 (Proses 1.0–6.0)** berformat SVG tajam tanpa pecah saat di-*zoom* di dalam video.

---

## 3. Perintah Instalasi Cepat (Terminal)

Jalankan perintah berikut di terminal proyekmu untuk menyiapkan seluruh *skills* produksi video dan aset animasi:

```bash
# 1. Pasang Agent Skills untuk produksi motion graphics, gaya sinematik, dan video launch
npx skills add bangtutorial/bang-motion
npx skills add lemomo-ai/lemo-opuscar
npx skills add latent-spaces/brag
npx skills add cathrynlavery/diagram-design

# 2. Pasang pustaka animasi inti untuk adegan HTML/React
npm install gsap lenis three @types/three vanta @shadergradient/react

# 3. Tarik aset komponen animasi pilihan dari React Bits & Motion Primitives
npx shadcn@latest add @react-bits/SplitText-TS-TW
npx shadcn@latest add @react-bits/BlurText-TS-TW
npx shadcn@latest add @react-bits/CountUp-TS-TW
npx shadcn@latest add @react-bits/SpotlightCard-TS-TW
npx shadcn@latest add @motion-primitives/morphing-dialog
```

*(Catatan: Untuk perekaman layar dengan auto-zoom, pasang aplikasi desktop **Cap** dari `CapSoftware/Cap`. Untuk narasi suara lokal di GPU RTX 3050 6GB VRAM, gunakan **VoiceStudio** `debpalash/VoiceStudio` atau **Kokoro TTS** bawaan `/brag`.)*

---

## 4. Storyboard Video Demo (Durasi Target: 75–90 Detik)

Gunakan struktur 5 adegan berikut sebagai *script* saat menjalankan `bang-motion` dan `Cap`:

1. **[00:00 – 00:15] Scene 1: Urgensi Masalah Kota Malang (`bang-motion` + `lemo-opuscar`)**
   * *Visual:* Latar `Vanta.TOPOLOGY` gelap-elegan dengan `CountUp` angka **`731,29 ton/hari`** timbulan sampah Kota Malang dan alarm batas **`450 ton/hari`** kapasitas rancang TPA Supit Urang yang terlampaui ($475\text{–}520\text{ ton/hari}$).
   * *Narasi:* Menjelaskan kesenjangan keterlacakan data antara 370 bank sampah, 5 TPS3R, 74 TPS, dan jembatan timbang TPA Supit Urang.
2. **[00:15 – 00:30] Scene 2: Arsitektur & Pilihan Teknologi (`diagram-design` + `GSAP`)**
   * *Visual:* Animasi grafik AHP & WDM (skor tertinggi **`4,14`** untuk LoRaWAN + ChirpStack + ThingsBoard CE), diikuti diagram 4 lapis dari sensor `Dragino LCC01-LB` dan `LDDS75` menuju server Pemkot.
   * *Narasi:* Menjelaskan mengapa arsitektur LoRaWAN AS923 berbaterai dipilih untuk efisiensi operasional jangka panjang.
3. **[00:30 – 00:55] Scene 3: Live Walkthrough Dashboard & Peta Spasial (`Cap` Auto-Zoom)**
   * *Visual:* Rekaman layar asli dashboard interaktif: mengklik titik TPS kritis ($\ge 80\%$) di Kecamatan Klojen & Sukun, melihat sinyal `RSSI/SNR`, dan memantau diagram aliran neraca massa hulu–hilir.
   * *Narasi:* Mendemonstrasikan pemantauan keterisian TPS dan neraca massa secara *real-time*.
4. **[00:55 – 01:15] Scene 4: Rekonsiliasi TPA & Simulasi Lapangan (`Cap` + `Motion Primitives`)**
   * *Visual:* Simulasi petugas memindai label QR TPS (termasuk indikator *mode offline*), lalu rekonsiliasi otomatis dengan data jembatan timbang TPA Supit Urang yang menandai *"Selisih Tak Terlacak"* serta pengecekan saldo poin warga anonim tanpa NIK.
   * *Narasi:* Menunjukkan akuntabilitas data dari petugas angkut hingga operator UPT TPA.
5. **[01:15 – 01:30] Scene 5: Dampak & Penutup (`brag` + `SplitText`)**
   * *Visual:* Ringkasan target penurunan porsi residu TPA dari **`64%` menuju `30%`**, integrasi JSON ke **Portal Satu Data Kota Malang**, dan kartu kredit Kelompok 19 — Praktikum Smart City ITS.

---

## 5. Prompt Siap Pakai untuk Coding Agent (`bang-motion` + `lemo-opuscar`)

Salin *prompt* berikut ke dalam **Claude Code / Cursor / Codex** untuk men-generate adegan pembuka dan penutup video motion graphics secara otomatis:

```text
Gunakan skill bang-motion, lemo-opuscar, dan diagram-design. Buatkan proyek video motion graphics resolusi 1920x1080 60fps berdurasi 45 detik (untuk digabungkan dengan rekaman layar dashboard) bertema "Smart Waste Tracking: Digitalisasi Pemantauan Aliran Sampah Kota Malang" (Kelompok 19 ITS).

Gunakan gaya visual sinematik "Technical Editorial & Spatial Command Center" (hindari klise AI generik, gunakan tipografi tegas, garis grid presisi, dan animasi GSAP/SVG yang halus).

Rangkaian Adegan:
1. Hook (0-12s): Animasi counter angka 731,29 ton/hari timbulan sampah Kota Malang (61% organik), lalu perbandingan bar visual kapasitas rancang TPA Supit Urang 450 ton/hari vs beban aktual 475-520 ton/hari dengan indikator peringatan ambang 90%/100%/110%.
2. Solusi & Skor AHP (12-24s): Grafik animasi perbandingan Weighted Decision Matrix: LoRaWAN + ChirpStack + ThingsBoard CE (4,14) vs NB-IoT Antares (3,62) vs ESP32 Wi-Fi/4G (2,28) dengan Consistency Ratio 1,8%.
3. Arsitektur 4 Lapis & DFD (24-38s): Animasi aliran paket data LoRaWAN AS923 dari Dragino LCC01-LB (timbang hulu) & Dragino LDDS75 (level 74 TPS) -> Gateway LPS8N/DLOS8N -> ChirpStack MQTT -> ThingsBoard CE & PostgreSQL -> Dashboard DLH & API Satu Data Kota Malang.
4. Outro (38-45s): Target penurunan residu dari 64% menuju 30% dan credit title Kelompok 19 Praktikum Smart City ITS.

Sertakan konfigurasi ekspor ke MP4 1080p dan siapkan placeholder slot [INSERT_CAP_DASHBOARD_RECORDING.mp4] pada detik ke-24 agar mudah digabungkan dengan rekaman layar Cap.
```