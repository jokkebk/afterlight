"""Stage an additive arcade release, preserving the live studio's other content.

Build color-share first. Supply a freshly downloaded public cabinets/index.html.
This command only writes .build/arcade-release; it never publishes or deletes remote files.
"""
from pathlib import Path
import argparse
import shutil

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--studio-page', required=True, type=Path)
args = parser.parse_args()
studio = args.studio_page.read_text()
link = '<a href="../apps/afterlight-arcade/">Arcade · Double feature</a>'
if 'href="../apps/afterlight-arcade/"' not in studio:
    marker = '<div class="destinations">'
    if studio.count(marker) != 1:
        raise SystemExit('Expected one studio navigation block; inspect the live page before publishing.')
    studio = studio.replace(marker, marker + link, 1)
source = ROOT / '.build/color-share'
out = ROOT / '.build/arcade-release'
if out.exists():
    shutil.rmtree(out)
for directory in ['apps/afterlight-arcade', 'apps/phase-break', 'lib/crt']:
    shutil.copytree(source / directory, out / directory)
(out / 'cabinets').mkdir()
(out / 'cabinets/index.html').write_text(studio)
files = [path for path in out.rglob('*') if path.is_file()]
print(f'Staged {len(files)} arcade files ({sum(p.stat().st_size for p in files)} bytes) in {out}')
