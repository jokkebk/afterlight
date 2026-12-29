"""Render the recorded numerical comparison; requires Pillow."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
RUN = ROOT / 'results/run-20260906T190353028792Z.json'
data = json.loads(RUN.read_text())
rows = [r for r in data['energySweep'] if r['scene'] == 'pulse' and r['tau'] == .002]
font_path = '/System/Library/Fonts/Helvetica.ttc'
def font(size):
    return ImageFont.truetype(font_path, size)

im = Image.new('RGB', (1440, 900), '#10150f')
d = ImageDraw.Draw(im)
fg, muted, green, orange = '#eef2e9', '#b6c1ae', '#c1d8a0', '#e5a271'
d.text((60, 40), 'Short pulses need interval integration', font=font(44), fill=fg)
d.text((60, 104), 'Modeled pulse energy recovered, relative to the direct event-history reference', font=font(25), fill=muted)
x0, x1, y0, y1 = 118, 1370, 218, 688
def y(v):
    return y1 - v / 160 * (y1-y0)
for tick in [0, 50, 100, 150]:
    d.line((x0, y(tick), x1, y(tick)), fill='#394133', width=2)
    d.text((x0-18, y(tick)), f'{tick}%', font=font(22), fill=muted, anchor='rm')
step = (x1-x0) / len(rows)
for i, r in enumerate(rows):
    cx = x0 + (i+.5)*step
    integrated = r['integratedEnergy']/r['referenceEnergy']*100
    endpoint = r['endpointSampleEnergy']/r['referenceEnergy']*100
    d.rectangle((cx-46, y(integrated), cx-8, y1), fill=green)
    d.rectangle((cx+8, y(endpoint), cx+46, y1), fill=orange)
    d.text((cx+27, y(endpoint)-13), f'{endpoint:.1f}%' if endpoint >= .1 else '<0.1%', font=font(20), fill=orange, anchor='mb')
    d.text((cx, y1+24), f'{r["outputHz"]:g}', font=font(24), fill=fg, anchor='mt')
d.rectangle((118, 167, 140, 189), fill=green)
d.text((152, 167), 'Interval integrated: 100%', font=font(23), fill=fg)
d.rectangle((530, 167, 552, 189), fill=orange)
d.text((564, 167), 'Instantaneous endpoint sample', font=font(23), fill=fg)
d.text((744, 747), 'Simulated output cadence (Hz)', font=font(24), fill=muted, anchor='mt')
d.text((60, 804), 'Single 2 ms exponential pulse · source 60 Hz · cell (96, 60) · observation 0–1 s', font=font(23), fill=muted)
d.text((60, 846), 'One fixed raster phase; linear light before clipping. Numerical experiment, not physical display calibration.', font=font(22), fill=muted)
out = ROOT / 'results/energy-cadence.png'
im.save(out)
print(out)
