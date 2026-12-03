import { useState } from 'react'
import { StatusTag, Card, CardHead, Badge } from '../components/ui'

/* ===================== Arsitektur empat lapis (Gambar 1) ===================== */
interface Comp { id: string; layer: 'app' | 'plat' | 'net' | 'dev'; x: number; w: number; t: string; s: string; fn: string; spec: string; st: 'V' | 'E' | 'A'; fr: string }
const LAYER = {
  app: { y: 22, label: 'APLIKASI', fill: '#eef5e8', tag: '#4d8a2f' },
  plat: { y: 176, label: 'PLATFORM', fill: '#e9edf5', tag: '#3d5a8c' },
  net: { y: 330, label: 'JARINGAN', fill: '#f7e9e9', tag: '#a85561' },
  dev: { y: 462, label: 'PERANGKAT', fill: '#f8f3df', tag: '#a8871f' },
}
const H = { app: 112, plat: 112, net: 104, dev: 112 }
const COMPS: Comp[] = [
  { id: 'dash', layer: 'app', x: 76, w: 195, t: 'Dashboard', s: 'Neraca hulu–hilir untuk DLH', fn: 'Menampilkan neraca sampah dari hulu sampai TPA, ekspor ke Satu Data, dan menu admin.', spec: 'Web, ThingsBoard CE + halaman kustom. Prototipe ini adalah rancangan antarmukanya.', st: 'E', fr: 'FR4, FR5, FR8' },
  { id: 'notif', layer: 'app', x: 291, w: 195, t: 'Notifikasi', s: 'TPS hampir penuh, beban TPA', fn: 'Peringatan saat TPS ≥80% atau beban TPA melewati ambang bertingkat 90/100/110%.', spec: 'Rule engine ThingsBoard; ringkasan harian untuk mencegah alert fatigue.', st: 'E', fr: 'FR2, FR5' },
  { id: 'petugas', layer: 'app', x: 506, w: 195, t: 'Aplikasi petugas', s: 'Scan QR, rit, foto, offline', fn: 'Pindai QR TPS untuk mencatat rit dan foto angkut; antrean offline dan geofence cadangan.', spec: 'PWA atau Android, dikembangkan sendiri.', st: 'E', fr: 'FR6' },
  { id: 'warga', layer: 'app', x: 721, w: 195, t: 'Aplikasi warga', s: 'Saldo poin, ID anonim', fn: 'Warga dan bank sampah melihat saldo poin dari setoran terpilah tanpa NIK.', spec: 'Baca-saja terbatas, ID dipseudonimkan.', st: 'A', fr: 'FR7' },
  { id: 'chirp', layer: 'plat', x: 76, w: 195, t: 'ChirpStack', s: 'Network server LoRaWAN', fn: 'Menerima uplink, mengelola perangkat (OTAA), dan mengantrekan perintah balik ke node.', spec: 'Open-source; meneruskan data ke ThingsBoard via MQTT.', st: 'V', fr: 'FR1, FR2' },
  { id: 'tb', layer: 'plat', x: 291, w: 195, t: 'ThingsBoard CE', s: 'Telemetri, alarm, dashboard', fn: 'Menyimpan telemetri, menjalankan rule engine dan alarm, serta dashboard.', spec: 'Apache 2.0; MQTT/HTTP/CoAP; tidak punya integrasi LoRaWAN bawaan sehingga dipasangkan ChirpStack.', st: 'V', fr: 'FR4, FR5' },
  { id: 'be', layer: 'plat', x: 506, w: 195, t: 'Backend aplikasi', s: 'Rit, tonase, poin, akun', fn: 'Mengelola rit, input manual tonase TPA, poin warga, akun, hak akses, dan log audit.', spec: 'Dikembangkan sendiri; RBAC dan TLS.', st: 'E', fr: 'FR3, FR6, FR7, FR8' },
  { id: 'pg', layer: 'plat', x: 721, w: 195, t: 'PostgreSQL', s: 'Master, ritasi, tonase, ledger', fn: 'Basis data master wilayah dan TPS, ritasi, tonase TPA, ledger poin, dan akun.', spec: 'Backup harian, retensi ≥30 hari, uji pemulihan 1× per semester.', st: 'A', fr: 'NF5' },
  { id: 'gw', layer: 'net', x: 76, w: 410, t: 'Gateway LoRaWAN AS923', s: '5–8 unit Dragino LPS8N / DLOS8N', fn: 'Meneruskan data LoRaWAN ke server lewat Ethernet atau 4G. Jumlah final ditentukan survei RF.', spec: 'LPS8N: SX1302, 10 jalur demodulasi, AS923, 5 V/2 A. DLOS8N: PoE 802.3af, 12 V/2 A, 27 dBm maks.', st: 'V', fr: 'NF2' },
  { id: 'net', layer: 'net', x: 506, w: 410, t: 'Internet atau LAN', s: 'HTTPS untuk ponsel dan PC timbang', fn: 'Jalur HTTPS untuk ponsel petugas dan komputer jembatan timbang.', spec: 'Disediakan Pemkot atau modul 4G opsional.', st: 'A', fr: 'NF5' },
  { id: 'lcc', layer: 'dev', x: 76, w: 195, t: 'Node timbang', s: 'Dragino LCC01-LB + load cell', fn: 'Menimbang sampah di fasilitas hulu per kategori.', spec: 'LoRaWAN 1.0.3 Class A, 100 g–10 T, baterai 8500 mAh hingga 5 tahun. Varian AS923 perlu konfirmasi ke produsen.', st: 'V', fr: 'FR1' },
  { id: 'ldds', layer: 'dev', x: 291, w: 195, t: 'Sensor level', s: 'Dragino LDDS75 ultrasonik', fn: 'Memantau tingkat isi kontainer TPS secara berkala.', spec: '280–7500 mm, ±(1 cm + 0,3% × jarak), uplink default 20 menit, baterai 5–10 tahun, IP66.', st: 'V', fr: 'FR2' },
  { id: 'jt', layer: 'dev', x: 506, w: 195, t: 'Jembatan timbang TPA', s: 'Sudah ada di TPA Supit Urang', fn: 'Sumber tonase masuk TPA per truk (bruto, neto).', spec: 'Format dan antarmuka data belum diketahui; tersedia input manual operator UPT.', st: 'A', fr: 'FR3' },
  { id: 'qr', layer: 'dev', x: 721, w: 195, t: 'Ponsel petugas + QR', s: 'Label QR laminasi di tiap TPS', fn: 'Mencatat rit angkut dengan pindai QR.', spec: 'Ponsel milik petugas atau DLH; label QR tahan cuaca.', st: 'A', fr: 'FR6' },
]
const cx = (c: Comp) => c.x + c.w / 2
const top = (c: Comp) => LAYER[c.layer].y + 14
const bot = (c: Comp) => LAYER[c.layer].y + 14 + 84
const get = (id: string) => COMPS.find(c => c.id === id)!

export function Arsitektur() {
  const [sel, setSel] = useState('chirp')
  const c = get(sel)
  const up = (a: string, b: string, label?: string, dx = 0) => {
    const A = get(a), B = get(b)
    const lo = Math.max(A.x, B.x) + 12, hi = Math.min(A.x + A.w, B.x + B.w) - 12
    const straight = lo <= hi
    const x1 = straight ? Math.min(hi, Math.max(lo, cx(A))) + dx : cx(A) + dx
    const x2 = straight ? x1 : cx(B) + dx
    const y1 = top(A), y2 = bot(B), ym = (y1 + y2) / 2
    return (
      <g key={a + b}>
        <path d={`M${x1},${y1} V${ym} H${x2} V${y2 + 1}`} fill="none" stroke="var(--color-brand)" strokeWidth="1.75" markerEnd="url(#arr)" />
        {label && <text x={(x1 + x2) / 2 + 6} y={ym - 4} fontSize="10.5" fill="var(--color-brand)" fontWeight="600" paintOrder="stroke" stroke="#fff" strokeWidth="3">{label}</text>}
      </g>
    )
  }
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <Card>
        <CardHead eyebrow="Gambar 1 · digambar ulang dengan prinsip diagram-design" title="Arsitektur empat lapis Smart Waste Tracking" />
        <div className="p-3">
          <svg viewBox="0 0 950 590" className="w-full h-auto" role="group" aria-label="Arsitektur empat lapis: perangkat, jaringan, platform, aplikasi">
            <defs>
              <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--color-brand)" /></marker>
              <marker id="arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--color-alert)" /></marker>
            </defs>
            {(Object.keys(LAYER) as (keyof typeof LAYER)[]).map(k => (
              <g key={k}>
                <rect x="0" y={LAYER[k].y} width="950" height={H[k] + 14} rx="6" fill={LAYER[k].fill} />
                <rect x="10" y={LAYER[k].y + 8} width="26" height={H[k] - 2} rx="13" fill={LAYER[k].tag} />
                <text transform={`translate(28,${LAYER[k].y + 8 + (H[k] - 2) / 2}) rotate(-90)`} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#fff" letterSpacing="1.5">{LAYER[k].label}</text>
              </g>
            ))}
            {up('lcc', 'gw', '', -0)}{up('ldds', 'gw')}{up('jt', 'net')}{up('qr', 'net')}
            {up('gw', 'chirp', 'LoRaWAN')}{up('net', 'be', 'HTTPS')}
            {up('tb', 'dash')}{up('tb', 'notif')}{up('be', 'petugas')}{up('be', 'warga')}
            {/* ChirpStack → ThingsBoard, Backend ↔ PostgreSQL */}
            <path d={`M${get('chirp').x + get('chirp').w},${top(get('chirp')) + 40} H${get('tb').x - 1}`} stroke="var(--color-brand)" strokeWidth="1.75" markerEnd="url(#arr)" fill="none" />
            <text x={get('chirp').x + get('chirp').w - 4} y={top(get('chirp')) + 34} fontSize="9" fill="var(--color-brand)" fontWeight="600" paintOrder="stroke" stroke="#fff" strokeWidth="3">MQTT</text>
            <path d={`M${get('be').x + get('be').w},${top(get('be')) + 40} H${get('pg').x - 1}`} stroke="var(--color-brand)" strokeWidth="1.75" markerEnd="url(#arr)" fill="none" />
            {/* Perintah balik */}
            <path d={`M${get('chirp').x + 30},${bot(get('chirp')) + 2} V${top(get('lcc')) - 2}`} stroke="var(--color-alert)" strokeWidth="1.75" strokeDasharray="5 4" fill="none" markerEnd="url(#arr2)" />
            <path d={`M${get('tb').x + 30},${bot(get('tb')) + 2} V${top(get('ldds')) - 2}`} stroke="var(--color-alert)" strokeWidth="1.75" strokeDasharray="5 4" fill="none" markerEnd="url(#arr2)" />
            <text x={get('chirp').x + 38} y={bot(get('chirp')) + 40} fontSize="10.5" fontWeight="600" fill="var(--color-alert)" paintOrder="stroke" stroke="#fff" strokeWidth="3">Perintah ubah interval</text>
            {COMPS.map(k => {
              const on = k.id === sel
              const y = top(k)
              return (
                <g key={k.id} role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => setSel(k.id)} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && setSel(k.id)}>
                  <rect x={k.x} y={y} width={k.w} height="84" rx="5" fill="#fff" stroke={on ? 'var(--color-ink)' : 'var(--color-line-strong)'} strokeWidth={on ? 2 : 1} />
                  <text x={k.x + 12} y={y + 28} fontSize="13.5" fontWeight="600">{k.t}</text>
                  <text x={k.x + 12} y={y + 46} fontSize="11" fill="var(--color-muted)">{k.s.length > 38 ? k.s.slice(0, 36) + '…' : k.s}</text>
                  <text x={k.x + 12} y={y + 68} fontSize="10" fontFamily="var(--font-mono)" fill={k.st === 'V' ? 'var(--color-ok)' : k.st === 'E' ? 'var(--color-warn)' : 'var(--color-faint)'}>[{k.st}] {k.fr}</text>
                </g>
              )
            })}
          </svg>
        </div>
        <p className="px-5 pb-4 text-xs text-muted">Garis hijau: arah data perangkat → aplikasi. Garis putus-putus oranye: perintah balik dari ChirpStack ke node. Klik komponen untuk rincian.</p>
      </Card>
      <Card className="self-start">
        <CardHead eyebrow={`Lapisan ${LAYER[c.layer].label.toLowerCase()}`} title={c.t} aside={<StatusTag s={c.st} />} />
        <dl className="p-5 space-y-3 text-[13px]">
          <div><dt className="eyebrow">Fungsi</dt><dd className="mt-0.5">{c.fn}</dd></div>
          <div><dt className="eyebrow">Spesifikasi</dt><dd className="mt-0.5 text-muted">{c.spec}</dd></div>
          <div><dt className="eyebrow">Memenuhi kebutuhan</dt><dd className="mt-0.5 font-mono text-xs">{c.fr}</dd></div>
        </dl>
        <div className="border-t border-line mx-5 py-3 text-xs text-muted flex flex-wrap gap-2 items-center"><StatusTag s="V" /> terverifikasi <StatusTag s="E" /> estimasi <StatusTag s="A" /> asumsi</div>
      </Card>
    </div>
  )
}

/* ============================ DFD Level 1 (Gambar 2) ============================ */
type NodeKind = 'E' | 'P' | 'D'
interface N { id: string; kind: NodeKind; x: number; y: number; w?: number; h?: number; r?: number; l1: string; l2?: string; note: string; where: string }
const NODES: N[] = [
  { id: 'E2', kind: 'E', x: 0, y: 47, w: 125, h: 54, l1: '[E2] Sensor & Node IoT', l2: 'LDDS75 & LCC01-LB', note: 'Mengirim payload LoRaWAN berisi level isi, berat, baterai, dan RSSI/SNR.', where: 'Tab Peta & Telemetri' },
  { id: 'D1', kind: 'D', x: 0, y: 113, w: 125, h: 54, l1: '[D1] Master Wilayah & TPS', l2: '74 TPS, 370 BS, sensor', note: 'Master DevEUI, koordinat TPS (geofence), dan fasilitas hulu.', where: 'Daftar perangkat dan TPS' },
  { id: 'E3', kind: 'E', x: 0, y: 180, w: 125, h: 50, l1: '[E3] Petugas Armada', l2: 'Driver / Loader DLH', note: 'Memindai QR TPS dan mengisi ID truk.', where: 'Tab Lapangan · simulator ponsel' },
  { id: 'E4', kind: 'E', x: 0, y: 290, w: 125, h: 50, l1: '[E4] Operator TPA', l2: 'Jembatan timbang', note: 'Memasukkan atau mengekspor berat bruto dan neto.', where: 'Tab Rekonsiliasi · form manual' },
  { id: 'E1', kind: 'E', x: 0, y: 407, w: 125, h: 50, l1: '[E1] Warga / Bank Sampah', l2: 'Penyetor terpilah', note: 'Menyetor sampah terpilah dan menerima poin.', where: 'Tab Lapangan · portal warga' },
  { id: 'P1', kind: 'P', x: 232, y: 73, r: 42, l1: '1.0', l2: 'Akuisisi & Dekode IoT', note: 'Memvalidasi DevEUI terhadap D1 dan menyimpan telemetri ke D2.', where: 'Tab Peta & Telemetri' },
  { id: 'P2', kind: 'P', x: 232, y: 190, r: 42, l1: '2.0', l2: 'Pencatatan TPS & QR', note: 'Mencatat rit dari scan QR; geofence TPS sebagai cadangan.', where: 'Tab Lapangan' },
  { id: 'P3', kind: 'P', x: 232, y: 315, r: 42, l1: '3.0', l2: 'Pencatatan Tonase TPA', note: 'Menyimpan bruto/neto jembatan timbang; plat dipetakan ke ID armada.', where: 'Tab Rekonsiliasi' },
  { id: 'P5', kind: 'P', x: 232, y: 432, r: 42, l1: '5.0', l2: 'Manajemen Insentif', note: 'Menghitung poin setoran dan mengembalikan saldo ke penyetor.', where: 'Tab Lapangan · kader & portal' },
  { id: 'D2', kind: 'D', x: 365, y: 50, w: 125, h: 48, l1: '[D2] Log Telemetri Sensor', note: 'Riwayat telemetri LDDS75 dan LCC01-LB.', where: 'ThingsBoard CE' },
  { id: 'D3', kind: 'D', x: 365, y: 181, w: 125, h: 48, l1: '[D3] Log Ritasi Armada', note: 'Waktu, TPS asal, truk, tujuan, foto bukti.', where: 'PostgreSQL' },
  { id: 'D4', kind: 'D', x: 365, y: 290, w: 125, h: 48, l1: '[D4] Riwayat Timbangan TPA', note: 'Waktu, ID truk, bruto, neto.', where: 'PostgreSQL' },
  { id: 'D5', kind: 'D', x: 365, y: 410, w: 125, h: 48, l1: '[D5] Ledger Insentif Warga', note: 'Setoran dan saldo poin per ID anonim.', where: 'PostgreSQL' },
  { id: 'P4', kind: 'P', x: 620, y: 215, r: 56, l1: '4.0', l2: 'Komputasi Neraca Massa & Rule Engine', note: 'Menggabungkan sensor, ritasi, residu TPA, dan reduksi hulu; membandingkan ritasi dengan tonase; memicu alarm bertingkat.', where: 'Tab Ringkasan & Rekonsiliasi' },
  { id: 'D6', kind: 'D', x: 728, y: 282, w: 125, h: 40, l1: '[D6] Agregasi Neraca Kota', note: 'Ringkasan harian per kecamatan dan fasilitas.', where: 'Tab Ringkasan' },
  { id: 'P6', kind: 'P', x: 938, y: 300, r: 42, l1: '6.0', l2: 'Dasbor & Sinkronisasi', note: 'Menyajikan dashboard hulu–hilir dan mengirim JSON agregat ke Satu Data.', where: 'Tab Ringkasan · tombol ekspor' },
  { id: 'E5', kind: 'E', x: 1065, y: 165, w: 130, h: 50, l1: '[E5] Eksekutif DLH', l2: 'Kepala Dinas & Kabid', note: 'Menerima alert beban TPA dan dashboard hulu–hilir.', where: 'Peran Admin / Pimpinan' },
  { id: 'E6', kind: 'E', x: 1065, y: 275, w: 130, h: 52, l1: '[E6] Portal Satu Data', l2: 'Diskominfo / Walidata', note: 'Menerima JSON agregat sesuai klasifikasi data.', where: 'Tab Rekonsiliasi · ekspor JSON' },
]
interface F { id: string; a: string; b: string; d: string; t: string; lx: number; ly: number; anchor?: 'start' | 'middle' }
const FLOWS: F[] = [
  { id: 'f1', a: 'E2', b: 'P1', d: 'M125,73 H190', t: 'Payload LoRaWAN', lx: 128, ly: 66 },
  { id: 'f2', a: 'D1', b: 'P1', d: 'M125,140 H165 V86 H192', t: 'Validasi DevEUI', lx: 128, ly: 134 },
  { id: 'f3', a: 'D1', b: 'P2', d: 'M165,140 V190 H190', t: 'Geofence TPS', lx: 128, ly: 160 },
  { id: 'f4', a: 'E3', b: 'P2', d: 'M125,205 H192', t: 'Scan QR & ID Truk', lx: 128, ly: 199 },
  { id: 'f5', a: 'P1', b: 'D2', d: 'M274,73 H365', t: 'Simpan Telemetri', lx: 282, ly: 66 },
  { id: 'f6', a: 'P2', b: 'D3', d: 'M274,198 H365', t: 'Simpan Ritasi', lx: 290, ly: 192 },
  { id: 'f7', a: 'E4', b: 'P3', d: 'M125,315 H190', t: 'Berat Bruto & Neto', lx: 128, ly: 309 },
  { id: 'f8', a: 'P3', b: 'D4', d: 'M274,315 H365', t: 'Simpan Log TPA', lx: 286, ly: 309 },
  { id: 'f9', a: 'E1', b: 'P5', d: 'M125,425 H190', t: 'Setoran Sampah', lx: 130, ly: 419 },
  { id: 'f10', a: 'P5', b: 'D5', d: 'M274,432 H365', t: 'Update Transaksi', lx: 282, ly: 426 },
  { id: 'f11', a: 'P5', b: 'E1', d: 'M232,474 V484 H62 V457', t: 'Reward & Poin', lx: 120, ly: 480 },
  { id: 'f12', a: 'D2', b: 'P4', d: 'M490,74 H620 V159', t: 'Data Sensor', lx: 520, ly: 68 },
  { id: 'f13', a: 'D3', b: 'P4', d: 'M490,205 H562', t: 'Data Ritase', lx: 494, ly: 199 },
  { id: 'f14', a: 'D4', b: 'P4', d: 'M490,314 H530 V230 H565', t: 'Data Residu TPA', lx: 494, ly: 308 },
  { id: 'f15', a: 'D5', b: 'P4', d: 'M490,434 H620 V272', t: 'Data Reduksi Hulu', lx: 528, ly: 428 },
  { id: 'f16', a: 'P4', b: 'D6', d: 'M648,262 V302 H728', t: 'Kalkulasi Neraca', lx: 654, ly: 296 },
  { id: 'f17', a: 'P4', b: 'E5', d: 'M676,212 H865 V190 H1065', t: 'Alert (>450 t/hari)', lx: 880, ly: 184 },
  { id: 'f18', a: 'D6', b: 'P6', d: 'M853,302 H896', t: 'Ringkasan Kota', lx: 855, ly: 296 },
  { id: 'f19', a: 'P6', b: 'E5', d: 'M938,258 V236 H1130 V215', t: 'Dashboard Hulu–Hilir', lx: 960, ly: 230 },
  { id: 'f20', a: 'P6', b: 'E6', d: 'M980,300 H1065', t: 'JSON Satu Data', lx: 984, ly: 294 },
]
export function Dfd() {
  const [sel, setSel] = useState<string>('P4')
  const n = NODES.find(x => x.id === sel)!
  const linked = (f: F) => f.a === sel || f.b === sel
  const fill = { E: '#fde68a', P: '#bfe3f7', D: '#cdeed2' } as const
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
      <Card>
        <CardHead eyebrow="Gambar 2 · 6 entitas, 6 proses, 6 penyimpanan" title="DFD Level 1: pemantauan neraca massa sampah" aside={<span className="flex gap-3 text-xs"><i className="not-italic"><b className="inline-block w-2.5 h-2.5 mr-1 align-middle" style={{ background: fill.E }} />Entitas</i><i className="not-italic"><b className="inline-block w-2.5 h-2.5 rounded-full mr-1 align-middle" style={{ background: fill.P }} />Proses</i><i className="not-italic"><b className="inline-block w-2.5 h-2.5 mr-1 align-middle" style={{ background: fill.D }} />Data</i></span>} />
        <div tabIndex={0} className="p-3 overflow-x-auto">
          <svg viewBox="-4 20 1210 480" className="w-full min-w-[820px] h-auto" role="group" aria-label="Data flow diagram level 1">
            <defs><marker id="dfa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#52525b" /></marker>
              <marker id="dfb" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--color-brand)" /></marker></defs>
            {FLOWS.map(f => (
              <g key={f.id} opacity={linked(f) ? 1 : 0.55}>
                <path d={f.d} fill="none" stroke={linked(f) ? 'var(--color-brand)' : '#71717a'} strokeWidth={linked(f) ? 2 : 1.1} markerEnd={linked(f) ? 'url(#dfb)' : 'url(#dfa)'} />
                <text x={f.lx} y={f.ly} fontSize="9.5" fill={linked(f) ? 'var(--color-brand)' : '#52525b'} fontWeight={linked(f) ? 600 : 400} paintOrder="stroke" stroke="#fff" strokeWidth="3">{f.t}</text>
              </g>
            ))}
            {NODES.map(k => (
              <g key={k.id} role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => setSel(k.id)} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && setSel(k.id)}>
                {k.kind === 'P'
                  ? <circle cx={k.x} cy={k.y} r={k.r} fill={fill.P} stroke={sel === k.id ? 'var(--color-ink)' : 'none'} strokeWidth="2.5" />
                  : <rect x={k.x} y={k.y} width={k.w} height={k.h} rx={k.kind === 'E' ? 3 : 6} fill={fill[k.kind]} stroke={sel === k.id ? 'var(--color-ink)' : 'none'} strokeWidth="2.5" />}
                {k.kind === 'P' ? (
                  <>
                    <text x={k.x} y={k.y - (k.r! > 50 ? 12 : 6)} textAnchor="middle" fontSize="12" fontWeight="600">{k.l1}</text>
                    {wrap(k.l2!, k.r! > 50 ? 16 : 13).map((ln, i) => <text key={i} x={k.x} y={k.y + 7 + i * 11.5 - (k.r! > 50 ? 6 : 0)} textAnchor="middle" fontSize="9.5">{ln}</text>)}
                  </>
                ) : (
                  <>
                    <text x={k.x! + k.w! / 2} y={k.y! + (k.l2 ? k.h! / 2 - 3 : k.h! / 2 + 3)} textAnchor="middle" fontSize="9.5" fontWeight="600">{k.l1}</text>
                    {k.l2 && <text x={k.x! + k.w! / 2} y={k.y! + k.h! / 2 + 10} textAnchor="middle" fontSize="9">{k.l2}</text>}
                  </>
                )}
              </g>
            ))}
          </svg>
        </div>
      </Card>
      <Card className="self-start">
        <CardHead eyebrow={n.kind === 'E' ? 'Entitas eksternal' : n.kind === 'P' ? 'Proses sistem' : 'Penyimpanan data'} title={`${n.l1}${n.l2 ? ' ' + n.l2 : ''}`} />
        <div className="p-5 text-[13px] space-y-3">
          <p>{n.note}</p>
          <p className="text-xs text-muted"><b className="text-ink">Diperagakan di:</b> {n.where}</p>
          <div><p className="eyebrow mb-1">Aliran terhubung</p><ul className="space-y-1">{FLOWS.filter(linked).map(f => <li key={f.id} className="text-xs flex gap-2"><Badge>{f.a} → {f.b}</Badge><span className="text-muted">{f.t}</span></li>)}</ul></div>
        </div>
      </Card>
    </div>
  )
}
function wrap(s: string, n: number) {
  const out: string[] = []; let cur = ''
  for (const w of s.split(' ')) { if ((cur + ' ' + w).trim().length > n) { out.push(cur); cur = w } else cur = (cur + ' ' + w).trim() }
  if (cur) out.push(cur)
  return out
}
