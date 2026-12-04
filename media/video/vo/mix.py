"""Gabungkan narasi + musik ke video. Musik turun otomatis saat narasi (sidechain). Juga menulis subtitle .srt."""
import csv, subprocess
from pathlib import Path
V = Path(__file__).parent
rows = [r for r in csv.reader(open(V / 'script.tsv'), delimiter='\t')]
MUSIC = V.parents[2] / '.agents/skills/brag/assets/music/happy-beats-business-moves-vol-11-by-ende-dot-app.mp3'
SRC, OUT = V.parent / 'smart-waste-tracking-demo-1440p.mp4', V.parent / 'smart-waste-tracking-demo-1440p-narasi.mp4'

def dur(f): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)]))
def ts(t): return f'{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{int(t % 60):02d},{int(round(t % 1 * 1000)):03d}'

srt = []
inputs, parts = ['-i', str(SRC), '-i', str(MUSIC)], []
for i, (a, b, t) in enumerate(rows):
    f = V / f'trim{i:02d}.wav'; inputs += ['-i', str(f)]
    ms = int(float(a) * 1000)
    parts.append(f'[{i + 2}:a]aresample=48000,adelay={ms}|{ms},apad=whole_dur=80[v{i}]')
    srt.append(f'{i + 1}\n{ts(float(a))} --> {ts(float(a) + dur(f) + 0.3)}\n{t}\n')
(V.parent / 'smart-waste-tracking-demo-narasi.srt').write_text('\n'.join(srt), encoding='utf-8')
n = len(rows)
fc = ';'.join(parts) + ';' + ''.join(f'[v{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0,volume=1.6,asplit=2[vo][sc];' \
     '[1:a]atrim=0:80,aresample=48000,afade=t=in:d=0.8,afade=t=out:st=76.5:d=3.5,volume=0.55[mu];' \
     '[mu][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[duck];' \
     '[duck][vo]amix=inputs=2:normalize=0,alimiter=limit=0.95[a]'
cmd = ['ffmpeg', '-loglevel', 'error', '-y', *inputs, '-i', str(V.parent / 'smart-waste-tracking-demo-narasi.srt'), '-filter_complex', fc,
       '-map', '0:v', '-map', '[a]', '-map', f'{n + 2}:s', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-c:s', 'mov_text',
       '-metadata:s:s:0', 'language=ind', '-movflags', '+faststart', '-t', '80', str(OUT)]
subprocess.run(cmd, check=True); print(OUT)
