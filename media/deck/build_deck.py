"""Deck sidang Smart Waste Tracking (Kelompok 19), gaya mengikuti referensi "701230 Smart City":
latar putih, judul serif di tengah, satu ilustrasi besar di tengah, poin bertitik warna di kiri dan kanan.

Jalankan: python3 build_deck.py -> smart-waste-tracking-k19.pptx
Aset di img/ dibuat dari assets.html (TPS, gauge, tumpukan lapis, basis data), tangkapan layar web, dan
ilustrasi kota dari file referensi pengguna. Angka dari proposal Bab 1-5 dan workbook K19-Modul 3.

Warna titik = warna tong pilah dan kontainer di aplikasi (hijau organik, ocher anorganik, abu residu, biru
kontainer) plus terakota untuk bahaya. Dipakai sebagai kode kategori, bukan dekorasi.
"""
from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from lxml import etree

HERE = Path(__file__).parent
IMG, SHOTS = HERE / 'img', HERE.parent / 'shots'
C = {k: RGBColor.from_string(v) for k, v in dict(
    ink='12261B', body='3A4F44', mute='6B7D73', brand='12794A', leaf='2FAE6E', mint='DDF3E5', ocher='D9A21B',
    blue='3B6F8C', slate='6B7D73', alert='C2410C', line='D7E4DC', white='FFFFFF', track='EDF3EF', deep='0B1F15').items()}
SERIF, SANS = 'Georgia', 'Calibri'

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]
PAGE = [0]


def text(sl, x, y, w, h, s, size=16, color='body', font=SANS, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=1.1):
    tb = sl.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame; tf.word_wrap = True; tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    for i, ln in enumerate(s if isinstance(s, list) else [s]):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align; p.line_spacing = spacing
        for r_text, st in (ln if isinstance(ln, list) else [(ln, {})]):
            r = p.add_run(); r.text = r_text
            r.font.size = Pt(st.get('size', size)); r.font.name = st.get('font', font)
            r.font.bold = st.get('bold', bold); r.font.color.rgb = C[st.get('color', color)]
    return tb


def shape(sl, kind, x, y, w, h, fill=None, line=None, lw=1.0):
    sh = sl.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    sh.shadow.inherit = False
    if fill: sh.fill.solid(); sh.fill.fore_color.rgb = C[fill]
    else: sh.fill.background()
    if line: sh.line.color.rgb = C[line]; sh.line.width = Pt(lw)
    else: sh.line.fill.background()
    return sh


def hatch(sh):
    spPr = sh._element.spPr
    for tag in ('a:solidFill', 'a:noFill'):
        for el in spPr.findall(qn(tag)): spPr.remove(el)
    patt = etree.Element(qn('a:pattFill')); patt.set('prst', 'wdUpDiag')
    fg = etree.SubElement(patt, qn('a:fgClr')); etree.SubElement(fg, qn('a:srgbClr')).set('val', 'B39B6B')
    bg = etree.SubElement(patt, qn('a:bgClr')); etree.SubElement(bg, qn('a:srgbClr')).set('val', 'EFE8D6')
    spPr.insert(1, patt)


def slide(title, sub=None, dark=False):
    sl = prs.slides.add_slide(BLANK); PAGE[0] += 1
    f = sl.background.fill; f.solid(); f.fore_color.rgb = C['deep' if dark else 'white']
    text(sl, 0.6, 0.38, 12.13, 0.7, title, 32, 'white' if dark else 'ink', SERIF, align=PP_ALIGN.CENTER)
    if sub: text(sl, 1.5, 1.08, 10.33, 0.4, sub, 15, 'mint' if dark else 'mute', align=PP_ALIGN.CENTER)
    if PAGE[0] > 1:
        text(sl, 0.6, 7.02, 6, 0.3, 'Smart Waste Tracking · Kelompok 19', 11, 'mute')
        text(sl, 11.73, 7.02, 1.0, 0.3, str(PAGE[0]), 11, 'mute', align=PP_ALIGN.RIGHT)
    return sl


def callout(sl, side, y, color, label, body, w=3.25, dark=False):
    """Poin bertitik seperti referensi: kiri rata kanan dengan titik di kanan, kanan rata kiri dengan titik di kiri."""
    if side == 'L':
        x, dx, al = 4.25 - w, 4.42, PP_ALIGN.RIGHT
    else:
        x, dx, al = 9.33, 8.94, PP_ALIGN.LEFT
    shape(sl, MSO_SHAPE.OVAL, dx, y + 0.07, 0.24, 0.24, color)
    two = len(label) * 0.145 > w   # perkiraan lebar Georgia tebal 17 pt: label dua baris menggeser isi
    text(sl, x, y, w, 0.8, label, 17, 'white' if dark else 'ink', SERIF, bold=True, align=al, spacing=1.0)
    text(sl, x, y + (0.74 if two else 0.42), w, 1.1, body, 14, 'mint' if dark else 'body', align=al, spacing=1.12)


def hero(sl, name, w=None, h=None, cx=6.667, top=1.75):
    from PIL import Image
    p = IMG / name if (IMG / name).exists() else SHOTS / name
    iw, ih = Image.open(p).size
    if w is None: w = h * iw / ih
    if h is None: h = w * ih / iw
    return sl.shapes.add_picture(str(p), Inches(cx - w / 2), Inches(top), Inches(w), Inches(h))


def source(sl, s, dark=False):
    text(sl, 1.2, 6.62, 10.93, 0.3, s, 11, 'mint' if dark else 'mute', align=PP_ALIGN.CENTER)


def notes(sl, s):
    sl.notes_slide.notes_text_frame.text = s


Y3 = [1.85, 3.55, 5.25]
Y2 = [2.3, 4.4]

# 1 judul -----------------------------------------------------------------------------------------
s = slide('Smart Waste Tracking', 'Digitalisasi pemantauan aliran sampah Kota Malang, dari TPS sampai TPA Supit Urang')
hero(s, 'city.png', w=4.6, top=1.95)
callout(s, 'L', Y3[0], 'brand', 'M. Hikari Reiziq Rakhmadinta', 'NRP 5027241079')
callout(s, 'L', Y3[1], 'ocher', "Ni'mah Fauziyyah Atok", 'NRP 5027241103')
callout(s, 'L', Y3[2], 'blue', 'Naufal Ardhana', 'NRP 5027241118')
callout(s, 'R', Y3[0], 'leaf', 'Kelompok 19', 'Proposal Final Project Praktikum Smart City')
callout(s, 'R', Y3[1], 'slate', 'Institut Teknologi Sepuluh Nopember', 'Pilar utama: Smart Environment')
callout(s, 'R', Y3[2], 'alert', 'Status rancangan', 'PoC akademik, belum diterapkan atau disetujui Pemkot dan DLH')
notes(s, 'Perkenalkan kelompok dan judul. Tegaskan bahwa ini rancangan PoC akademik.')

# 2 masalah ---------------------------------------------------------------------------------------
s = slide('Beban TPA melampaui kapasitas rancang', 'Angka berbeda sumber dan periode, tidak dirata-ratakan')
hero(s, 'gauge.png', w=4.4, top=2.05)
text(s, 4.4, 4.85, 4.53, 0.8, '475–520 t', 40, 'alert', SERIF, align=PP_ALIGN.CENTER)
text(s, 4.4, 5.6, 4.53, 0.4, 'masuk TPA per hari dari kapasitas 450 t', 14, 'body', align=PP_ALIGN.CENTER)
callout(s, 'L', Y3[0], 'ink', '731,29 t/hari', 'timbulan sampah Kota Malang 2024, sekitar 61% organik')
callout(s, 'L', Y3[1], 'leaf', '± 200 t/hari', 'dikelola lewat TPS3R, TPST, dan bank sampah (Wali Kota, Sep 2025)')
callout(s, 'L', Y3[2], 'slate', '64%', 'porsi sampah yang masuk TPA, terhadap target residu 30%')
callout(s, 'R', Y3[0], 'brand', '450 t/hari', 'kapasitas rancang TPA Supit Urang (Kementerian PUPR, 2021)')
callout(s, 'R', Y3[1], 'alert', '475 t/hari', 'masuk TPA pada pemantauan 2025 (Pemkot Malang, 2026)')
callout(s, 'R', Y3[2], 'alert', '514–520 t/hari', 'menurut DLH pada November 2025 (Saputra, 2025b)')
source(s, 'Status kelebihan kapasitas formal perlu rekapitulasi jembatan timbang dari UPT Pengelolaan TPA.')

# 3 celah -----------------------------------------------------------------------------------------
s = slide('Tonase tercatat di TPA, asalnya belum tertelusur', 'Celah utama, diposisikan sebagai hipotesis kerja')
hero(s, 'tps.png', w=4.3, top=1.75)
callout(s, 'L', Y2[0], 'leaf', 'Fasilitas hulu', '370 bank sampah, 5 TPS3R, 1 TPST, 22 rumah PKD, 2 PDU. Kontribusinya belum tercatat konsisten')
callout(s, 'L', Y2[1], 'blue', '74 TPS', 'keterisian kontainer belum dipantau, sehingga jadwal angkut tidak berbasis data')
callout(s, 'R', Y2[0], 'ocher', '43 truk DLH', 'ritasi belum tertaut ke TPS asal muatan')
callout(s, 'R', Y2[1], 'alert', 'Jembatan timbang TPA', 'mencatat berat truk, tetapi tidak tahu dari TPS mana muatan berasal')
b = shape(s, MSO_SHAPE.RECTANGLE, 4.6, 5.75, 4.13, 0.34); hatch(b)
text(s, 3.2, 6.17, 6.93, 0.4, 'belum terlacak: selisih antara asal sampah dan tonase di TPA', 14, 'ink', align=PP_ALIGN.CENTER)
source(s, 'Proposal tidak menyatakan Kota Malang belum memiliki sistem digital persampahan. Perlu konfirmasi lewat wawancara dan audit alur data.')

# 4 isu -------------------------------------------------------------------------------------------
s = slide('Persampahan menjadi isu prioritas', 'Tiga isu kandidat dinilai dengan APKL dan USG')
ring = shape(s, MSO_SHAPE.OVAL, 4.92, 1.9, 3.5, 3.5, 'mint', 'brand', 6)
text(s, 4.92, 2.55, 3.5, 1.2, '15', 80, 'brand', SERIF, align=PP_ALIGN.CENTER)
text(s, 4.92, 3.85, 3.5, 0.9, ['skor USG tertinggi', 'persampahan / TPA'], 16, 'ink', align=PP_ALIGN.CENTER)
callout(s, 'L', Y3[0], 'brand', 'Persampahan', 'APKL 20, USG 15. Peringkat pertama')
callout(s, 'L', Y3[1], 'blue', 'Akses layanan kesehatan', 'APKL 19, USG 13')
callout(s, 'L', Y3[2], 'slate', 'Pengangguran terbuka', 'APKL 18, USG 12')
callout(s, 'R', Y3[0], 'leaf', 'APKL', 'Aktual, Problematik, Kekhalayakan, Layak. Ketiga isu lolos')
callout(s, 'R', Y3[1], 'ocher', 'USG', 'Urgency, Seriousness, Growth untuk menentukan peringkat')
callout(s, 'R', Y3[2], 'alert', 'Akar masalah', 'dianalisis dengan fishbone, iceberg, dan 5 Whys')
source(s, 'Sumber: workbook K19-Modul 3 Praktikum Smart City (Kelompok 19, 2026).')

# 5 rumusan ---------------------------------------------------------------------------------------
s = slide('Rumusan masalah')
ring = shape(s, MSO_SHAPE.OVAL, 4.92, 1.9, 3.5, 3.5, None, 'brand', 6)
text(s, 5.12, 2.75, 3.1, 1.8, ['Bagaimana setiap ton', 'tertelusur dari asal', 'sampai TPA?'], 20, 'ink', SERIF, align=PP_ALIGN.CENTER, spacing=1.15)
callout(s, 'L', Y3[0], 'leaf', '1 · Aliran hulu–hilir', 'di bagian mana keterlacakan antara TPS, TPS3R, bank sampah, pengangkutan, dan TPA perlu diperkuat?')
callout(s, 'L', Y3[1], 'blue', '2 · Arsitektur', 'lapisan perangkat, jaringan, platform, dan aplikasi yang sesuai infrastruktur Kota Malang')
callout(s, 'L', Y3[2], 'ocher', '3 · Pencatatan', 'berat, keterisian TPS, ritasi, dan tonase yang tertelusur ke sumber, waktu, lokasi, dan pencatat')
callout(s, 'R', Y2[0], 'brand', '4 · Kelayakan PoC', 'cara menguji kelayakan teknis, operasional, tata kelola, dan biaya, serta indikator keberhasilannya')
callout(s, 'R', Y2[1], 'alert', '5 · Risiko', 'ketidakstabilan jaringan, akurasi sensor, kualitas data, dan perlindungan data')

# 6 tujuan ----------------------------------------------------------------------------------------
s = slide('Tujuan: PoC neraca massa yang tertelusur', 'Rancang, uji di pilot terbatas, lalu nilai sebelum diperluas')
hero(s, 'miniatur_round.png', w=3.7, top=1.85)
callout(s, 'L', Y3[0], 'leaf', 'Memetakan aliran', 'sampah hulu–hilir dan celah keterlacakan data')
callout(s, 'L', Y3[1], 'blue', 'Mencatat terstruktur', 'berat sampah, keterisian TPS, dan ritasi armada')
callout(s, 'L', Y3[2], 'ocher', 'Menyatukan data', 'sensor dan tonase jembatan timbang di dashboard neraca massa')
callout(s, 'R', Y3[0], 'alert', 'Peringatan ambang', 'dapat dikonfigurasi, termasuk telemetri yang tidak masuk')
callout(s, 'R', Y3[1], 'brand', 'Pilot terbatas', 'menguji keterlacakan bersama DLH dan UPT Pengelolaan TPA')
callout(s, 'R', Y3[2], 'slate', 'Menilai kelayakan', 'teknis, operasional, tata kelola, dan biaya')

# 7 AHP / WDM -------------------------------------------------------------------------------------
s = slide('LoRaWAN berbaterai memperoleh skor tertinggi', 'Bobot kriteria dari AHP, penilaian dengan Weighted Decision Matrix skala 1–5')
base, colw, gap = 5.6, 1.0, 0.35
for i, (k, v, col) in enumerate([('A', 4.14, 'brand'), ('B', 3.62, 'blue'), ('C', 2.28, 'slate')]):
    x = 6.667 - (3 * colw + 2 * gap) / 2 + i * (colw + gap)
    h = v / 5 * 3.2
    shape(s, MSO_SHAPE.RECTANGLE, x, base - h, colw, h, col)
    text(s, x - 0.3, base - h - 0.65, colw + 0.6, 0.6, f'{v:.2f}'.replace('.', ','), 26, col if col != 'slate' else 'mute', SERIF, align=PP_ALIGN.CENTER)
    text(s, x, base + 0.1, colw, 0.4, k, 18, 'ink', SERIF, bold=True, align=PP_ALIGN.CENTER)
callout(s, 'L', Y3[0], 'brand', 'A · LoRaWAN berbaterai', 'ChirpStack dan ThingsBoard Community Edition')
callout(s, 'L', Y3[1], 'blue', 'B · NB-IoT', 'platform terkelola Antares')
callout(s, 'L', Y3[2], 'slate', 'C · ESP32 Wi-Fi/4G', 'ThingsBoard CE, perlu catu daya tetap')
callout(s, 'R', Y3[0], 'leaf', 'CR 1,8%', 'matriks perbandingan berpasangan konsisten (di bawah 10%)')
callout(s, 'R', Y3[1], 'ocher', 'Cocok untuk TPS', 'node berbaterai bisa dipasang di TPS tanpa listrik')
callout(s, 'R', Y3[2], 'alert', 'Tanpa biaya SIM', 'jaringan privat, tidak ada langganan per node')
source(s, 'Sumber: workbook K19, lembar 2.3 AHP dan WDM.')

# 8 arsitektur ------------------------------------------------------------------------------------
s = slide('Arsitektur empat lapis', 'Data mengalir ke atas, perintah ubah interval mengalir balik ke node')
hero(s, 'stack.png', h=4.9, top=1.6)
callout(s, 'R', 1.95, 'brand', 'Aplikasi', 'dashboard DLH, aplikasi petugas (scan QR, offline), portal warga, API Satu Data')
callout(s, 'L', 2.95, 'ocher', 'Platform', 'ChirpStack (network server, MQTT), ThingsBoard CE (rule engine, alarm), PostgreSQL')
callout(s, 'R', 3.95, 'blue', 'Jaringan', 'gateway Dragino LPS8N / DLOS8N, LoRaWAN AS923; seluler untuk ponsel petugas')
callout(s, 'L', 4.95, 'slate', 'Perangkat', 'Dragino LDDS75 (level TPS), LCC01-LB (timbang hulu), ponsel dan label QR')

# 9 alur kerja ------------------------------------------------------------------------------------
s = slide('Enam proses, setiap data tertelusur', 'Setiap catatan membawa stempel waktu, ID lokasi, dan ID perangkat atau petugas')
hero(s, 'db.png', w=2.9, top=2.0)
text(s, 5.0, 5.55, 3.33, 0.4, 'D1 master · D2 telemetri · D3 ritasi', 13, 'mute', align=PP_ALIGN.CENTER)
text(s, 5.0, 5.85, 3.33, 0.4, 'D4 tonase · D5 poin · D6 agregat', 13, 'mute', align=PP_ALIGN.CENTER)
callout(s, 'L', Y3[0], 'slate', '1.0 Akuisisi sensor', 'DevEUI divalidasi ke master, telemetri disimpan')
callout(s, 'L', Y3[1], 'ocher', '2.0 Pencatatan rit', 'scan QR TPS, geofence cadangan, mode offline')
callout(s, 'L', Y3[2], 'blue', '3.0 Tonase TPA', 'jembatan timbang lewat CSV atau input manual, lalu API')
callout(s, 'R', Y3[0], 'brand', '4.0 Neraca + rule engine', 'ritasi dicocokkan dengan tonase, ambang bertingkat')
callout(s, 'R', Y3[1], 'leaf', '5.0 Insentif warga', 'setoran terpilah, poin per ID anonim tanpa NIK')
callout(s, 'R', Y3[2], 'alert', '6.0 Dashboard + sinkron', 'agregat kota dan JSON ke Satu Data Kota Malang')

# 10 ambang ---------------------------------------------------------------------------------------
s = slide('Peringatan bertingkat', 'Ambang awal, dikalibrasi saat pilot dan disepakati dengan DLH')
hero(s, 'gauge.png', w=4.4, top=1.95)
text(s, 4.4, 4.75, 4.53, 0.6, 'Beban TPA terhadap 450 t', 16, 'ink', SERIF, bold=True, align=PP_ALIGN.CENTER)
shape(s, MSO_SHAPE.RECTANGLE, 4.6, 5.45, 4.13, 0.3, 'track')
shape(s, MSO_SHAPE.RECTANGLE, 4.6, 5.45, 4.13 * .64, 0.3, 'alert')
shape(s, MSO_SHAPE.RECTANGLE, 4.6 + 4.13 * .30 - 0.02, 5.35, 0.04, 0.5, 'brand')
text(s, 4.4, 5.9, 4.53, 0.4, 'porsi ke TPA 64%, target residu 30%', 13, 'body', align=PP_ALIGN.CENTER)
callout(s, 'L', Y2[0], 'alert', 'TPS ≥ 80%', 'kontainer siap angkut, tombol Kirim truk muncul')
callout(s, 'L', Y2[1], 'slate', 'Senyap > 24 jam', 'perangkat tidak mengirim data, termasuk baterai di bawah ambang')
callout(s, 'R', Y3[0], 'ocher', '405 t · siaga', '90% kapasitas rancang')
callout(s, 'R', Y3[1], 'alert', '> 450 t · peringatan', '100% kapasitas rancang')
callout(s, 'R', Y3[2], 'alert', '> 495 t · kritis', '110% kapasitas rancang')
source(s, 'Kelompok tidak menjanjikan penurunan tonase dalam besaran tertentu sebelum baseline dan evaluasi pilot tersedia.')

# 11 prototipe: pusat kendali ---------------------------------------------------------------------
s = slide('Prototipe: Pusat Kendali', 'smart-waste-tracking-malang.vercel.app · data simulasi')
pic = hero(s, 'kendali.png', w=4.45, top=2.45)
shape(s, MSO_SHAPE.RECTANGLE, 6.667 - 4.45 / 2 - 0.04, 2.41, 4.53, 4.45 * 9 / 16 + 0.08, None, 'line', 1)
callout(s, 'L', Y2[0], 'alert', 'Beban TPA', 'gauge dengan tanda 405, 450, dan 495 t, terbaca dalam satu detik')
callout(s, 'L', Y2[1], 'brand', 'Kirim truk', 'dari daftar tindakan langsung ke TPS yang penuh')
callout(s, 'R', Y2[0], 'blue', 'Peta 3D kota', 'sensor, truk bergerak di jalan nyata, dan zona TPA')
callout(s, 'R', Y2[1], 'ocher', 'Neraca massa', 'dikurangi di hulu, masuk TPA, dan belum terlacak')

# 12 prototipe: lapangan --------------------------------------------------------------------------
s = slide('Prototipe: dari TPS sampai timbangan', 'Klik TPS di peta, kamera terbang ke miniatur 3D bersensor')
hero(s, 'miniatur_round.png', w=3.7, top=1.85)
callout(s, 'L', Y2[0], 'blue', 'Miniatur TPS', 'tinggi timbunan di kontainer mengikuti persen isi dari sensor')
callout(s, 'L', Y2[1], 'ocher', 'Aplikasi petugas', 'scan QR TPS, mode offline, sinkron saat sinyal kembali')
callout(s, 'R', Y3[0], 'brand', 'Rit & timbangan', 'timbangan TPA ditautkan otomatis ke rit dari truk yang sama')
callout(s, 'R', Y3[1], 'alert', 'Tanpa ritasi', 'tonase yang belum punya scan QR terhitung sebagai selisih')
callout(s, 'R', Y3[2], 'leaf', 'Portal setoran', 'poin warga per ID anonim, tanpa NIK, batas 100 poin per hari')

# 13 backend --------------------------------------------------------------------------------------
s = slide('Backend API dan PostgreSQL', 'API Hono di Vercel, basis data Neon PostgreSQL, 27 uji otomatis lulus')
hero(s, 'db.png', w=2.9, top=2.0)
callout(s, 'L', Y2[0], 'slate', 'Penerima ChirpStack', 'validasi DevEUI, jarak 0–7500 mm, uplink ganda dibuang')
callout(s, 'L', Y2[1], 'ocher', 'Ritasi dan timbangan', 'idempoten, antrean offline disinkron dalam satu batch')
callout(s, 'R', Y2[0], 'brand', 'Neraca dan ekspor', 'tren 30 hari, JSON Satu Data tanpa plat, ID truk, atau data warga')
callout(s, 'R', Y2[1], 'alert', 'Hak akses per peran', 'tujuh peran sesuai matriks pengguna. Login masih token demo')

# 14 rencana --------------------------------------------------------------------------------------
s = slide('Pilot 8 bulan sebelum keputusan perluasan', 'Jadwal usulan, disesuaikan dengan kesepakatan DLH dan UPT TPA', dark=True)
xs = [2.6, 6.667, 10.73]
ln = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(xs[0]), Inches(2.45), Inches(xs[2]), Inches(2.45)); ln.line.color.rgb = C['leaf']; ln.line.width = Pt(3)
for x, col, b, n, d in zip(xs, ['ocher', 'leaf', 'blue'], ['Bulan 1–3', 'Bulan 4–6', 'Bulan 7–8'], ['Pengembangan', 'Implementasi', 'Evaluasi'],
                           ['wawancara, survei RF minimal 10 titik, desain, pengadaan, perangkat lunak', 'instalasi, kalibrasi, uji terbatas, operasi pilot 3 bulan', 'indikator, rekonsiliasi neraca, laporan, keputusan perluasan']):
    shape(s, MSO_SHAPE.OVAL, x - 0.2, 2.25, 0.4, 0.4, col)
    text(s, x - 1.8, 2.85, 3.6, 0.4, b, 14, 'mint', align=PP_ALIGN.CENTER)
    text(s, x - 1.8, 3.2, 3.6, 0.5, n, 22, 'white', SERIF, align=PP_ALIGN.CENTER)
    text(s, x - 1.8, 3.75, 3.6, 1.0, d, 14, 'mint', align=PP_ALIGN.CENTER)
callout(s, 'L', 5.0, 'leaf', 'Sampel pilot (asumsi)', 'sekitar 10 TPS bersensor, sebagian fasilitas hulu, 1–2 gateway, satu jembatan timbang', w=3.6, dark=True)
callout(s, 'R', 5.0, 'alert', 'Belum dilakukan', 'survei radio, konfirmasi data jembatan timbang, verifikasi AS923, persetujuan DLH', w=3.6, dark=True)
text(s, 4.9, 5.25, 3.53, 0.8, 'Terima kasih', 30, 'white', SERIF, align=PP_ALIGN.CENTER)

out = HERE / 'smart-waste-tracking-k19.pptx'
prs.save(out); print(out, PAGE[0], 'slide')
