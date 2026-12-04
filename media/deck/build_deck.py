"""Deck sidang Smart Waste Tracking (Kelompok 19). Jalankan: python3 build_deck.py -> smart-waste-tracking-k19.pptx

Semua angka diambil dari proposal Bab 1-5 dan workbook K19-Modul 3. Shape PowerPoint asli supaya mudah disunting.
Font: Georgia untuk judul (serif editorial, tersedia di Windows/macOS), Calibri untuk isi.
"""
from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn

HERE = Path(__file__).parent
SHOTS = HERE.parent / 'shots'
C = {k: RGBColor.from_string(v) for k, v in dict(
    deep='0B1F15', brand='12794A', leaf='6FD49A', paper='EEF8F1', ink='12261B', body='2B4A3A', mute='5B7466',
    alert='C2410C', warn='B7791F', line='CFE3D6', white='FFFFFF', pale='DDF3E5', hatch='B39B6B', track='E2EEE6').items()}
SERIF, SANS = 'Georgia', 'Calibri'

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]


def bg(slide, color):
    f = slide.background.fill
    f.solid(); f.fore_color.rgb = C[color]


def text(slide, x, y, w, h, s, size=20, color='ink', font=SANS, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=1.1):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame; tf.word_wrap = True; tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    lines = s if isinstance(s, list) else [s]
    for i, ln in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align; p.line_spacing = spacing
        runs = ln if isinstance(ln, list) else [(ln, {})]
        for r_text, st in runs:
            r = p.add_run(); r.text = r_text
            r.font.size = Pt(st.get('size', size)); r.font.name = st.get('font', font)
            r.font.bold = st.get('bold', bold); r.font.color.rgb = C[st.get('color', color)]
    return tb


def box(slide, x, y, w, h, fill='white', line=None, shape=MSO_SHAPE.RECTANGLE, radius=None):
    sh = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    sh.shadow.inherit = False
    if fill: sh.fill.solid(); sh.fill.fore_color.rgb = C[fill]
    else: sh.fill.background()
    if line: sh.line.color.rgb = C[line]; sh.line.width = Pt(1)
    else: sh.line.fill.background()
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE: sh.adjustments[0] = radius
    return sh


def hatch(sh):
    """Isian arsir untuk 'belum terlacak', sama dengan aplikasi."""
    spPr = sh._element.spPr
    for tag in ('a:solidFill', 'a:noFill', 'a:gradFill', 'a:pattFill'):
        for el in spPr.findall(qn(tag)): spPr.remove(el)
    from lxml import etree
    patt = etree.SubElement(spPr, qn('a:pattFill')); patt.set('prst', 'wdUpDiag')
    fg = etree.SubElement(patt, qn('a:fgClr')); etree.SubElement(fg, qn('a:srgbClr')).set('val', 'B39B6B')
    bgc = etree.SubElement(patt, qn('a:bgClr')); etree.SubElement(bgc, qn('a:srgbClr')).set('val', 'E9E2CF')
    ln = spPr.find(qn('a:ln'))
    if ln is not None: spPr.remove(ln); spPr.append(ln)


def arrow(slide, x1, y1, x2, y2, color='brand', width=2.25):
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    c.line.color.rgb = C[color]; c.line.width = Pt(width)
    ln = c.line._get_or_add_ln()
    from lxml import etree
    etree.SubElement(ln, qn('a:tailEnd')).set('type', 'triangle')
    return c


def header(slide, n, kicker, title):
    bg(slide, 'paper')
    text(slide, 0.7, 0.5, 9, 0.3, kicker, 14, 'brand', bold=True)
    text(slide, 0.7, 0.8, 11.9, 1.0, title, 30, 'ink', SERIF)
    text(slide, 12.0, 7.0, 0.7, 0.3, str(n), 12, 'mute', align=PP_ALIGN.RIGHT)
    text(slide, 0.7, 7.0, 8, 0.3, 'Smart Waste Tracking · Kelompok 19', 12, 'mute')


def source(slide, s):
    text(slide, 0.7, 6.6, 11.9, 0.35, s, 11, 'mute')


def notes(slide, s):
    slide.notes_slide.notes_text_frame.text = s


def picture(slide, path, x, y, w=None, h=None, border=True):
    if border: box(slide, x - 0.03, y - 0.03, (w or 0) + 0.06, (h or 0) + 0.06, 'line')
    return slide.shapes.add_picture(str(path), Inches(x), Inches(y), Inches(w) if w else None, Inches(h) if h else None)


# 1 ---------------------------------------------------------------- judul
s = prs.slides.add_slide(BLANK); bg(s, 'deep')
text(s, 0.8, 0.9, 6.3, 0.4, 'Proposal Final Project · Praktikum Smart City', 16, 'leaf', bold=True)
text(s, 0.8, 1.4, 6.4, 1.8, ['Smart Waste', 'Tracking'], 50, 'white', SERIF, spacing=1.0)
text(s, 0.8, 3.25, 6.2, 1.2, 'Digitalisasi pemantauan aliran sampah Kota Malang, dari TPS sampai TPA Supit Urang', 22, 'pale')
text(s, 0.8, 4.7, 6.2, 1.6, ['M. Hikari Reiziq Rakhmadinta · 5027241079', "Ni'mah Fauziyyah Atok · 5027241103", 'Naufal Ardhana · 5027241118'], 16, 'pale', spacing=1.35)
text(s, 0.8, 6.5, 6.2, 0.4, 'Kelompok 19 · Institut Teknologi Sepuluh Nopember', 14, 'leaf')
picture(s, SHOTS / 'miniatur.png', 7.4, 1.25, w=5.4, border=False)
text(s, 7.4, 4.45, 5.4, 0.4, 'Prototipe: miniatur 3D TPS bersensor di peta kota (data simulasi)', 12, 'leaf')
notes(s, 'Perkenalkan kelompok dan judul. Tegaskan sejak awal bahwa ini rancangan PoC akademik, belum diterapkan atau disetujui Pemkot/DLH.')

# 2 ---------------------------------------------------------------- masalah
s = prs.slides.add_slide(BLANK); header(s, 2, 'Latar belakang', 'Beban TPA melampaui kapasitas rancang')
rows = [('Timbulan sampah kota (2024)', 731.29, 'ink'), ('Masuk TPA, pemantauan 2025', 475, 'alert'), ('Masuk TPA menurut DLH, Nov 2025', 520, 'alert'), ('Kapasitas rancang TPA', 450, 'brand')]
X0, W0, MAXV = 4.6, 7.4, 750
for i, (lab, v, col) in enumerate(rows):
    y = 2.2 + i * 0.95
    text(s, 0.7, y + 0.08, 3.8, 0.5, lab, 17, 'body')
    box(s, X0, y, W0, 0.55, 'track')
    box(s, X0, y, W0 * v / MAXV, 0.55, col)
    shown = '514–520' if v == 520 else f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.').rstrip('0').rstrip(',')
    text(s, X0 + W0 * v / MAXV + 0.12, y + 0.06, 1.6, 0.5, f'{shown} t', 18, col, bold=True)
xl = X0 + W0 * 450 / MAXV
ln = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(xl), Inches(2.05), Inches(xl), Inches(5.95)); ln.line.color.rgb = C['brand']; ln.line.width = Pt(1.5); ln.line.dash_style = 4
text(s, xl - 1.0, 5.98, 2.0, 0.3, 'batas 450 t/hari', 12, 'brand', align=PP_ALIGN.CENTER)
source(s, 'Sumber: DLH Kota Malang via Pemkot Malang (2025); Pemkot Malang (2026); Saputra (2025b); Kementerian PUPR (2021). Angka berbeda sumber dan periode, tidak dirata-ratakan.')
notes(s, '731,29 t/hari timbulan 2024, 61% organik. Sekitar 200 t dikelola di hulu (Wali Kota, Sep 2025). Masuk TPA 475 t (64,69%) hingga 514–520 t/hari. Status kelebihan kapasitas formal perlu rekap jembatan timbang UPT TPA.')

# 3 ---------------------------------------------------------------- celah
s = prs.slides.add_slide(BLANK); header(s, 3, 'Celah utama', 'Tonase tercatat di TPA, asalnya belum tertelusur')
steps = [('Hulu', '370 bank sampah, 5 TPS3R, 1 TPST, 22 rumah PKD, 2 PDU', 'brand'), ('TPS', '74 TPS, keterisian tidak dipantau', 'ink'), ('Armada', '43 truk DLH, ritasi tidak tertaut ke TPS asal', 'ink'), ('TPA Supit Urang', 'Jembatan timbang mencatat berat truk', 'alert')]
for i, (h, d, col) in enumerate(steps):
    x = 0.7 + i * 3.1
    b = box(s, x, 2.3, 2.75, 2.1, 'white', 'line', MSO_SHAPE.ROUNDED_RECTANGLE, .05)
    text(s, x + 0.25, 2.5, 2.3, 0.5, h, 19, col, SERIF)
    text(s, x + 0.25, 3.15, 2.3, 1.2, d, 15, 'body')
    if i < 3: arrow(s, x + 2.78, 3.35, x + 3.07, 3.35, 'mute', 1.5)
gap = box(s, 3.8, 4.75, 9.0, 0.5); hatch(gap)
text(s, 0.7, 4.8, 3.0, 0.45, 'Belum terlacak', 18, 'ink', bold=True)
text(s, 0.7, 5.5, 12, 0.9, 'Kelompok memosisikan celah ini sebagai hipotesis kerja yang masih perlu dikonfirmasi lewat wawancara dan audit alur data. Proposal tidak menyatakan bahwa Kota Malang belum memiliki sistem digital persampahan.', 16, 'body')
source(s, 'Sumber: ANTARA Jatim (2026); Saputra (2025a); proposal Bab 1.')

# 4 ---------------------------------------------------------------- pemilihan isu
s = prs.slides.add_slide(BLANK); header(s, 4, 'Pemilihan isu', 'Persampahan unggul di penilaian USG')
cols = [('Persampahan / TPA Supit Urang', 20, 15, True), ('Akses layanan kesehatan dasar', 19, 13, False), ('Pengangguran terbuka', 18, 12, False)]
text(s, 5.6, 1.95, 3.2, 0.4, 'APKL (lolos semua)', 14, 'mute', bold=True)
text(s, 9.1, 1.95, 3.2, 0.4, 'USG (peringkat)', 14, 'mute', bold=True)
for i, (n, apkl, usg, top) in enumerate(cols):
    y = 2.5 + i * 1.15
    text(s, 0.7, y + 0.12, 4.7, 0.6, n, 19, 'ink' if top else 'body', bold=top)
    box(s, 5.6, y + 0.1, 3.0, 0.5, 'track'); box(s, 5.6, y + 0.1, 3.0 * apkl / 20, 0.5, 'leaf' if top else 'line')
    text(s, 5.6 + 3.1, y + 0.12, 0.6, 0.5, str(apkl), 18, 'ink')
    box(s, 9.1, y + 0.1, 3.0, 0.5, 'track'); box(s, 9.1, y + 0.1, 3.0 * usg / 15, 0.5, 'brand' if top else 'line')
    text(s, 9.1 + 3.1, y + 0.12, 0.6, 0.5, str(usg), 18, 'brand' if top else 'ink', bold=top)
text(s, 0.7, 6.0, 12, 0.5, 'Analisis akar masalah memakai fishbone, iceberg, dan 5 Whys. Pilar utama: Smart Environment.', 16, 'body')
source(s, 'Sumber: workbook K19-Modul 3 Praktikum Smart City (Kelompok 19, 2026).')

# 5 ---------------------------------------------------------------- rumusan & tujuan
s = prs.slides.add_slide(BLANK); header(s, 5, 'Rumusan masalah dan tujuan', 'PoC neraca massa yang tertelusur')
rm = ['Di bagian mana keterlacakan data hulu, angkut, dan TPA perlu diperkuat?', 'Arsitektur empat lapis apa yang sesuai kebutuhan dan infrastruktur Kota Malang?',
      'Bagaimana setiap data tertelusur ke sumber, waktu, lokasi, dan pencatatnya?', 'Bagaimana kelayakan PoC diuji dan indikator apa yang dipakai?', 'Bagaimana risiko jaringan, sensor, kualitas data, dan privasi dimitigasi?']
text(s, 0.7, 1.95, 5.8, 0.4, 'Rumusan masalah', 16, 'brand', bold=True)
text(s, 0.7, 2.45, 5.8, 4, [f'{i + 1}.  {t}' for i, t in enumerate(rm)], 15, 'body', spacing=1.25)
text(s, 7.0, 1.95, 5.6, 0.4, 'Tujuan', 16, 'brand', bold=True)
tj = ['Memetakan aliran sampah dan celah keterlacakan', 'Mencatat berat, keterisian TPS, dan ritasi secara terstruktur', 'Menyatukan sensor dan tonase jembatan timbang di dashboard',
      'Peringatan ambang yang dapat dikonfigurasi', 'Menguji keterlacakan lewat pilot bersama DLH dan UPT TPA', 'Menilai kelayakan teknis, operasional, tata kelola, dan biaya']
text(s, 7.0, 2.45, 5.6, 4, [f'{i + 1}.  {t}' for i, t in enumerate(tj)], 15, 'body', spacing=1.25)

# 6 ---------------------------------------------------------------- AHP / WDM
s = prs.slides.add_slide(BLANK); header(s, 6, 'Pemilihan solusi', 'LoRaWAN berbaterai memperoleh skor tertinggi')
alts = [('A', 'LoRaWAN berbaterai + ChirpStack + ThingsBoard CE', 4.14, 'brand'), ('B', 'NB-IoT + platform Antares', 3.62, 'mute'), ('C', 'ESP32 Wi-Fi/4G + ThingsBoard CE', 2.28, 'line')]
for i, (k, n, v, col) in enumerate(alts):
    y = 2.2 + i * 1.2
    text(s, 0.7, y, 8, 0.4, f'Alternatif {k} · {n}', 17, 'ink' if i == 0 else 'body', bold=i == 0)
    box(s, 0.7, y + 0.45, 9.6, 0.45, 'track'); box(s, 0.7, y + 0.45, 9.6 * v / 5, 0.45, col)
    text(s, 10.6, y + 0.25, 2, 0.8, f'{v:.2f}'.replace('.', ','), 34, 'brand' if i == 0 else 'mute', SERIF)
text(s, 0.7, 5.95, 12, 0.6, 'Bobot kriteria dari AHP dengan consistency ratio 1,8% (di bawah ambang 10%), lalu dinilai dengan Weighted Decision Matrix skala 1–5. Node berbaterai cocok untuk TPS tanpa listrik dan tanpa biaya SIM per node.', 15, 'body')
source(s, 'Sumber: workbook K19, lembar 2.3 AHP dan WDM.')

# 7 ---------------------------------------------------------------- arsitektur
s = prs.slides.add_slide(BLANK); header(s, 7, 'Rancangan sistem', 'Arsitektur empat lapis')
layers = [('Perangkat', ['Dragino LDDS75', 'level TPS, ultrasonik'], ['Dragino LCC01-LB', 'node timbang hulu'], ['Ponsel + label QR', 'ritasi petugas']),
          ('Jaringan', ['Gateway LPS8N / DLOS8N', 'LoRaWAN AS923'], ['Seluler / Wi-Fi', 'aplikasi petugas'], None),
          ('Platform', ['ChirpStack', 'network server, MQTT'], ['ThingsBoard CE', 'rule engine, alarm'], ['PostgreSQL', 'master, ritasi, tonase']),
          ('Aplikasi', ['Dashboard DLH', 'neraca massa, ambang'], ['Aplikasi petugas', 'scan QR, mode offline'], ['API Satu Data', 'JSON agregat'])]
for i, (lay, *nodes) in enumerate(layers):
    y = 1.95 + i * 1.12
    text(s, 0.7, y + 0.28, 1.9, 0.5, lay, 18, 'brand', SERIF)
    for j, nd in enumerate(nodes):
        if not nd: continue
        x = 2.8 + j * 3.4
        focal = (lay == 'Jaringan' and j == 0)
        box(s, x, y, 3.1, 0.88, 'pale' if focal else 'white', 'brand' if focal else 'line', MSO_SHAPE.ROUNDED_RECTANGLE, .08)
        text(s, x + 0.2, y + 0.1, 2.8, 0.4, nd[0], 15, 'ink', bold=True)
        text(s, x + 0.2, y + 0.45, 2.8, 0.4, nd[1], 13, 'body')
    if i < 3: arrow(s, 4.35, y + 0.9, 4.35, y + 1.1, 'mute', 1.5)
text(s, 0.7, 6.45, 12, 0.4, 'Data mengalir dari perangkat ke aplikasi. Perintah ubah interval kirim mengalir balik dari ChirpStack ke node.', 14, 'body')

# 8 ---------------------------------------------------------------- alur kerja
s = prs.slides.add_slide(BLANK); header(s, 8, 'Alur kerja sistem', 'Enam proses, setiap data tertelusur')
procs = [('1.0', 'Akuisisi sensor', 'DevEUI divalidasi ke master (D1), telemetri disimpan (D2)'), ('2.0', 'Pencatatan rit', 'Scan QR TPS, geofence cadangan, mode offline (D3)'),
         ('3.0', 'Tonase TPA', 'Jembatan timbang: CSV atau input manual, lalu API (D4)'), ('4.0', 'Neraca + rule engine', 'Ritasi dicocokkan dengan tonase, ambang bertingkat'),
         ('5.0', 'Insentif warga', 'Setoran terpilah, poin per ID anonim (D5)'), ('6.0', 'Dashboard + sinkron', 'Agregat kota (D6), JSON ke Satu Data')]
for i, (k, n, d) in enumerate(procs):
    x, y = 0.7 + (i % 3) * 4.15, 2.05 + (i // 3) * 2.15
    box(s, x, y, 3.85, 1.85, 'pale' if k == '4.0' else 'white', 'brand' if k == '4.0' else 'line', MSO_SHAPE.ROUNDED_RECTANGLE, .05)
    text(s, x + 0.25, y + 0.2, 3.4, 0.4, f'Proses {k}', 13, 'brand', bold=True)
    text(s, x + 0.25, y + 0.5, 3.4, 0.5, n, 20, 'ink', SERIF)
    text(s, x + 0.25, y + 1.05, 3.4, 0.8, d, 14, 'body')
source(s, 'Sumber: proposal Bab 5.2 dan DFD Level 1.')

# 9 ---------------------------------------------------------------- ambang & indikator
s = prs.slides.add_slide(BLANK); header(s, 9, 'Ambang dan indikator', 'Peringatan bertingkat, dikalibrasi saat pilot')
th = [('TPS siap angkut', '≥ 80%', 'keterisian kontainer', 'alert'), ('TPA siaga', '405 t', '90% kapasitas rancang', 'warn'), ('TPA peringatan', '> 450 t', '100% kapasitas rancang', 'alert'),
      ('TPA kritis', '> 495 t', '110% kapasitas rancang', 'alert'), ('Telemetri senyap', '> 24 jam', 'tanpa data masuk', 'ink')]
for i, (n, v, d, col) in enumerate(th):
    x = 0.7 + i * 2.48
    box(s, x, 2.15, 2.25, 2.2, 'white', 'line', MSO_SHAPE.ROUNDED_RECTANGLE, .05)
    text(s, x + 0.2, 2.3, 1.9, 0.4, n, 14, 'body', bold=True)
    text(s, x + 0.2, 2.8, 1.9, 0.8, v, 26, col, SERIF)
    text(s, x + 0.2, 3.65, 1.9, 0.6, d, 13, 'body')
text(s, 0.7, 4.75, 5.5, 0.4, 'Porsi sampah ke TPA', 16, 'brand', bold=True)
box(s, 0.7, 5.25, 7.5, 0.5, 'track'); box(s, 0.7, 5.25, 7.5 * .64, 0.5, 'alert')
tline = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(0.7 + 7.5 * .30), Inches(5.12), Inches(0.7 + 7.5 * .30), Inches(5.88)); tline.line.color.rgb = C['brand']; tline.line.width = Pt(2.5)
text(s, 0.7 + 7.5 * .64 + 0.12, 5.28, 1.2, 0.4, '64%', 16, 'alert', bold=True)
text(s, 0.7 + 7.5 * .30 - 0.6, 5.92, 1.2, 0.4, 'target 30%', 13, 'brand', align=PP_ALIGN.CENTER)
text(s, 8.7, 4.75, 4.0, 1.6, 'Kelompok tidak menjanjikan penurunan tonase dalam besaran tertentu sebelum baseline dan evaluasi pilot tersedia.', 14, 'body')
source(s, 'Sumber: proposal Bab 4–5; porsi 64% dari ANTARA Jatim (2026b).')

# 10 --------------------------------------------------------------- prototipe: pusat kendali
s = prs.slides.add_slide(BLANK); header(s, 10, 'Prototipe', 'Pusat Kendali dalam satu layar')
picture(s, SHOTS / 'kendali.png', 0.7, 1.9, w=8.3)
text(s, 9.35, 2.0, 3.3, 4.5, [[('Beban TPA', {'bold': True, 'color': 'ink'})], 'gauge dengan tanda 405, 450, 495 t', '',
                               [('TPS siap angkut', {'bold': True, 'color': 'ink'})], 'tombol Kirim truk langsung dari peringatan', '',
                               [('Peta 3D kota', {'bold': True, 'color': 'ink'})], 'sensor, truk di jalan nyata, zona TPA', '',
                               [('Neraca massa', {'bold': True, 'color': 'ink'})], 'hulu, masuk TPA, belum terlacak'], 15, 'body', spacing=1.1)
text(s, 0.7, 6.65, 8.3, 0.3, 'smart-waste-tracking-malang.vercel.app · data simulasi', 12, 'mute')

# 11 --------------------------------------------------------------- prototipe: lapangan
s = prs.slides.add_slide(BLANK); header(s, 11, 'Prototipe', 'Setiap rit dicocokkan dengan timbangan')
picture(s, SHOTS / 'miniatur.png', 0.7, 1.95, w=6.0)
picture(s, SHOTS / 'rit.png', 6.95, 1.95, w=5.7)
text(s, 0.7, 5.45, 6.0, 1.0, 'Klik TPS di peta: kamera terbang ke miniatur 3D. Tinggi timbunan mengikuti persen isi dari sensor.', 14, 'body')
text(s, 6.95, 5.35, 5.7, 1.0, 'Rit & Timbangan: timbangan TPA otomatis ditautkan ke rit scan QR dari truk yang sama. Sisanya terhitung sebagai tonase tanpa ritasi.', 14, 'body')

# 12 --------------------------------------------------------------- backend
s = prs.slides.add_slide(BLANK); header(s, 12, 'Implementasi prototipe', 'Backend API dan basis data PostgreSQL')
items = [('Penerima ChirpStack', 'validasi DevEUI, rentang sensor 0–7500 mm, buang fCnt ganda'), ('Ritasi dan timbangan', 'idempoten, sinkron antrean offline, penautan otomatis'),
         ('Neraca dan ekspor', 'tren 30 hari, JSON Satu Data tanpa plat, ID truk, atau data warga'), ('Hak akses per peran', 'admin, operator TPA, pengelola, petugas, kader, warga, pimpinan')]
for i, (n, d) in enumerate(items):
    y = 2.0 + i * 1.0
    text(s, 0.7, y, 4.2, 0.4, n, 18, 'ink', bold=True)
    text(s, 4.9, y + 0.03, 7.8, 0.8, d, 16, 'body')
box(s, 0.7, 6.0, 11.9, 0.02, 'line')
text(s, 0.7, 6.15, 11.9, 0.45, [[('Stack: ', {'bold': True}), ('Vite + React + MapLibre, API Hono di Vercel, PostgreSQL Neon. 27 uji otomatis lulus. ', {}), ('Login masih token demo per peran.', {'color': 'alert'})]], 14, 'body')
notes(s, 'Backend mengikuti penyimpanan data D1–D6 di proposal. Untuk PoC lapangan, ChirpStack dan ThingsBoard CE tetap menjadi platform sesuai rancangan; API ini menerima HTTP integration ChirpStack.')

# 13 --------------------------------------------------------------- batasan & rencana
s = prs.slides.add_slide(BLANK); bg(s, 'deep')
text(s, 0.7, 0.5, 9, 0.3, 'Batasan dan rencana pilot', 14, 'leaf', bold=True)
text(s, 0.7, 0.8, 11.9, 1.0, 'Pilot 8 bulan sebelum keputusan perluasan', 30, 'white', SERIF)
phases = [('Bulan 1–3', 'Pengembangan', 'wawancara, survei RF minimal 10 titik, desain, RFQ, perangkat lunak'), ('Bulan 4–6', 'Implementasi', 'instalasi, kalibrasi, uji terbatas, operasi pilot 3 bulan'),
          ('Bulan 7–8', 'Evaluasi', 'indikator, rekonsiliasi neraca, laporan, keputusan perluasan')]
for i, (b, n, d) in enumerate(phases):
    x = 0.7 + i * 4.1
    box(s, x, 2.1, 3.8, 0.08, 'leaf' if i == 1 else 'brand')
    text(s, x, 2.35, 3.8, 0.4, b, 14, 'leaf', bold=True)
    text(s, x, 2.75, 3.8, 0.5, n, 22, 'white', SERIF)
    text(s, x, 3.3, 3.6, 1.0, d, 15, 'pale')
text(s, 0.7, 4.65, 5.8, 0.4, 'Sampel pilot (asumsi)', 15, 'leaf', bold=True)
text(s, 0.7, 5.05, 5.8, 1.4, 'Sekitar 10 TPS bersensor lintas kecamatan, sebagian fasilitas hulu bertimbang, 1–2 gateway, dan satu jembatan timbang.', 15, 'pale')
text(s, 7.0, 4.65, 5.6, 0.4, 'Belum dilakukan', 15, 'leaf', bold=True)
text(s, 7.0, 5.05, 5.6, 1.6, 'Survei radio, konfirmasi data jembatan timbang, verifikasi pita AS923, penetapan server, dan persetujuan DLH. Rancangan ini konseptual dan akademik.', 15, 'pale')
text(s, 0.7, 6.95, 11.9, 0.35, 'Terima kasih · smart-waste-tracking-malang.vercel.app', 14, 'leaf')

out = HERE / 'smart-waste-tracking-k19.pptx'
prs.save(out); print(out)
