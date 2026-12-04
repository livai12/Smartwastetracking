"""Narasi per adegan dengan edge-tts (id-ID-GadisNeural), tempo natural. Jalankan: python3 gen.py"""
import asyncio, csv, edge_tts

VOICE, RATE = 'id-ID-GadisNeural', '-2%'
rows = [r for r in csv.reader(open('script.tsv'), delimiter='\t')]


async def one(i, txt):
    for _ in range(5):
        try:
            await asyncio.wait_for(edge_tts.Communicate(txt, VOICE, rate=RATE, pitch='-2Hz').save(f'raw{i:02d}.mp3'), 120)
            print('ok', i, flush=True)
            return
        except Exception as e:
            print('retry', i, repr(e), flush=True)
            await asyncio.sleep(3)


async def main():
    for i, r in enumerate(rows):
        await one(i, r[2])

asyncio.run(main())
