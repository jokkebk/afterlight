"""Build a small, static, prefix-independent color demo. No publication side effects."""
from pathlib import Path
import html, hashlib, re, shutil
ROOT = Path(__file__).resolve().parents[2]
LAB = Path(__file__).resolve().parent
OUT = ROOT / '.build/color-share'
OUT.mkdir(parents=True, exist_ok=True)
assets = {name: LAB / name for name in ['index.html', 'style.css', 'app.mjs', 'model.mjs', 'gpu.mjs', 'source.mjs', 'optics.mjs', 'optics-model.mjs']}
assets.update({'spatial/model.mjs': ROOT / 'experiments/spatial-lab/model.mjs', 'spatial/gpu.mjs': ROOT / 'experiments/spatial-lab/gpu.mjs', 'motion/style.css': ROOT / 'experiments/motion-lab/style.css'})
CABINET = ROOT / 'experiments/cabinet-lab'
assets.update({'cabinets/' + name: CABINET / name for name in ['index.html','app.mjs','profile.mjs','looks/c64-pal-1702.json']})
for folder,names in {'signal-lab':['model.mjs','gpu.mjs','validate.html','validate.mjs'],'ui':['controls.mjs','controls.css'],'reader':['index.html','style.css','app.mjs','renderer.mjs','monitor.mjs','looks.mjs','markdown.mjs','welcome.md'],'motion-lab':['index.html','style.css','app.mjs','gpu.mjs','model.mjs','source.mjs','studio.mjs','studio.css']}.items():
    dest={'motion-lab':'motion','signal-lab':'signal'}.get(folder,folder)
    assets.update({dest+'/'+name:ROOT/'experiments'/folder/name for name in names})
for name in ['research/01-technical-groundwork.md','PRODUCT-IDEA.md','experiments/04-temporal-findings.md']:
    assets['documents/'+name]=ROOT/'docs'/name
assets.update({'aster/' + name: ROOT / 'experiments/texture-lab' / name for name in ['index.html','style.css','app.mjs','source.mjs','look.mjs','validate.html','validate.mjs','README.md']})
# Keep module-relative asset URLs and serve the same library to all demos.
for path in sorted((ROOT / 'lib/crt').rglob('*')):
    if path.is_file() and not path.name.startswith(('test-', 'validate')) and path.suffix in {'.mjs', '.png', '.json', '.glb', '.css', '.wav'}:
        assets[str(path.relative_to(ROOT))] = path
for name in ['index.html', 'style.css', 'app.mjs', 'game.mjs', 'paint.mjs', 'README.md']:
    assets['apps/phase-break/' + name] = ROOT / 'apps/phase-break' / name
for name in ['index.html', 'style.css', 'app.mjs', 'game.mjs', 'paint.mjs', 'menu.mjs', 'cabinet.mjs', 'presets.mjs', 'README.md']:
    assets['apps/afterlight-arcade/' + name] = ROOT / 'apps/afterlight-arcade' / name
revision = hashlib.sha256(b''.join(p.read_bytes() for p in assets.values()) + (LAB / 'README.md').read_bytes() + (CABINET / 'README.md').read_bytes() + Path(__file__).read_bytes()).hexdigest()[:12]
for name, source in assets.items():
    if source.suffix in ['.png', '.glb', '.wav']:
        target = OUT / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
        continue
    value = source.read_text()
    value = value.replace('.mjs', '.js')
    if not name.startswith(('lib/crt/', 'apps/afterlight-arcade/')):
        if name.startswith(('spatial/', 'motion/', 'cabinets/', 'aster/')):
            value = value.replace('../../lib/', '../lib/')
        elif '/' not in name:
            value = value.replace('../../lib/', './lib/')
        value = value.replace('../spatial-lab/', '../spatial/' if '/' in name else './spatial/').replace('../motion-lab/', '../motion/' if '/' in name else './motion/').replace('../cabinet-lab/', '../cabinets/' if '/' in name else './cabinets/')
        value = value.replace('../signal-lab/', '../signal/').replace('../texture-lab/', '../aster/')
        if name.startswith('reader/'):
            value = value.replace('../../docs/', '../documents/')
        if name == 'motion/index.html':
            value = value.replace('<a href="validate.html">Numerical checks ↗</a>', '')
        if name == 'cabinets/index.html':
            value = value.replace('../../apps/', '../apps/')
            value = value.replace('href="../color-lab/"', 'href="../"').replace('href="README.md"', 'href="about.html"').replace('<a href="validate.html">Numerical checks</a>', '')
        if name.startswith(('cabinets/','signal/','reader/')):
            value = value.replace('../color-lab/', '../')
        if name == 'index.html':
            value = value.replace('../cabinet-lab/', './cabinets/')
            value = value.replace('href="../reader/"', 'href="./reader/"')
            value = value.replace('<a href="validate.html">Run numerical validation ↗</a> · ', '')
            value = value.replace('href="README.md"', 'href="about.html"')
            value = value.replace(' · <a href="../motion-lab/">Motion playground ↗</a>', '')
        if name.endswith('app.mjs'):
            value = value.replace("$('#capture').hidden=!['localhost','127.0.0.1'].includes(location.hostname);", "$('#capture').hidden=true;")
    # Color-lab shims were moved to the deployment root.
    if name in ('gpu.mjs', 'model.mjs', 'optics.mjs', 'optics-model.mjs'):
        value = value.replace('../../lib/', './lib/')
    # Version module and stylesheet references together for cached public deployments.
    value = re.sub(r"([./\w-]+\.(?:js|css))(?=[\"'])", lambda m: m.group(1) + '?v=' + revision, value)
    target = OUT / name.replace('.mjs', '.js')
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(value)
notes = html.escape((LAB / 'README.md').read_text())
(OUT / 'about.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Afterlight · About this study</title><link rel="stylesheet" href="style.css"><main><a href="./">← Color playground</a><pre>' + notes + '</pre></main></html>')
cabinet_notes = html.escape((CABINET / 'README.md').read_text())
(OUT / 'cabinets/about.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Afterlight · Cabinet notes</title><link rel="stylesheet" href="../lib/crt/cabinets/style.css"><style>pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><main><a href="./">← Cabinet workshop</a><pre>' + cabinet_notes + '</pre></main></html>')
# The existing share URL now opens the consolidated studio; the color lab remains available.
shutil.copyfile(OUT/'index.html',OUT/'color.html')
(OUT/'index.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./cabinets/?v='+revision+'"><title>Afterlight</title><a href="./cabinets/?v='+revision+'">Open the visual studio</a></html>')
print(f'Built {len(assets)+3} files in {OUT}; revision {revision}')
