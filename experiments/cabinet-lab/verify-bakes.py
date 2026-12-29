"""Inspect the shipped bakes and compare the linear basis sum to an independent
unit-white Cycles render. Needs numpy and Pillow; no Blender at validation time.
This checks a numerical approximation, not a physical monitor.
"""
from pathlib import Path
import json,hashlib,argparse
import numpy as np
from PIL import Image
LAB=Path(__file__).resolve().parent
parser=argparse.ArgumentParser();parser.add_argument('--model',action='append');parser.add_argument('--output',type=Path);args=parser.parse_args()

def linear(p):
 a=np.asarray(Image.open(p).convert('RGB'),dtype=np.float64)/255
 return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)

results=[]
for id in (args.model or ['commodore-1702','ibm-5153','aster-73']):
 folder=LAB/'../../lib/crt/cabinets/assets'/id;m=json.loads((folder/'manifest.json').read_text());parts=[linear(folder/f'basis-{i:02}.png') for i in range(12)];summed=sum(parts);white=linear(folder/'transport-white.png');difference=summed-white
 alpha=np.asarray(Image.open(folder/'room.png'))[:,:,3];ys,xs=np.nonzero(alpha);bounds=[int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())];w,h=m['bake']['output'];assert bounds[0]>0 and bounds[1]>0 and bounds[2]<w-1 and bounds[3]<h-1
 mask=linear(folder/'screen-mask.png')[:,:,0];assert .2<float(mask.mean())<.7;assert mask[:20,:].max()==0 and mask[:,:20].max()==0
 assert np.isfinite(summed).all() and summed.max()>0 and white.sum()>0
 result={'cabinet':id,'roomSize':[w,h],'coveredBoundsPixels':bounds,'screenCoverage':float(mask.mean()),'basisSumVsWhite':{'rmseLinear':float(np.sqrt(np.mean(difference**2))),'maxAbsolute':float(np.abs(difference).max()),'relativeL2':float(np.linalg.norm(difference)/np.linalg.norm(white)),'sumEnergyRatio':float(summed.sum()/white.sum()),'note':'Monte Carlo samples, independent denoising and 8-bit storage make the baked approximation non-exact. This excludes error from approximating arbitrary input by 4x3 regional averages.'},'runtimeFilesBytes':sum((folder/n).stat().st_size for n in ['room.png','screen-mask.png','manifest.json']+[f'basis-{i:02}.png' for i in range(12)]),'sha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(folder.iterdir()) if p.is_file()}}
 if m.get('wear'):
  worn=sum(linear(folder/f'worn-basis-{i:02}.png') for i in range(12));worn_white=linear(folder/'worn-transport-white.png');error=worn-worn_white
  worn_alpha=np.asarray(Image.open(folder/'worn-room.png'))[:,:,3]
  assert np.array_equal(alpha>127,worn_alpha>127),'Wear must not change the cabinet silhouette'
  result['wearAlphaMaxByteDifference']=int(np.abs(alpha.astype(int)-worn_alpha.astype(int)).max()) # Small sampling differences; runtime always uses pristine coverage.
  assert float(np.abs(linear(folder/'worn-room.png')-linear(folder/'room.png')).max())>.02,'Wear endpoint should visibly change material response'
  # Appearance acceptance: distinct local marks with stable overall brightness.
  # Encoded RGB diagnostics exclude glass and antialiased silhouettes; these
  # are not photometric measurements or proof of realistic aging.
  pristine_rgb=np.asarray(Image.open(folder/'room.png').convert('RGB'),dtype=float)/255
  worn_rgb=np.asarray(Image.open(folder/'worn-room.png').convert('RGB'),dtype=float)/255
  housing=(alpha>250)&(mask<.0006)
  a=pristine_rgb[housing];b=worn_rgb[housing];delta=np.max(np.abs(a-b),axis=1)
  appearance={'meanEncodedRgbShift':float(b.mean()-a.mean()),'fractionWithChangeAbove008':float(np.mean(delta>.08)),'fractionWithin003':float(np.mean(delta<.03)),'note':'Whole opaque housing, excluding glass; encoded RGB appearance diagnostic, not photometry.'}
  assert abs(appearance['meanEncodedRgbShift'])<.015,'Wear should not behave like a global exposure adjustment'
  assert appearance['fractionWithChangeAbove008']>.01,'Full wear needs clearly contrasting localized marks'
  assert appearance['fractionWithin003']>.85,'Intact finish should remain intact'
  result['wearAppearance']=appearance
  result['wearBasisSumVsWhite']={'rmseLinear':float(np.sqrt(np.mean(error**2))),'maxAbsolute':float(np.abs(error).max()),'relativeL2':float(np.linalg.norm(error)/np.linalg.norm(worn_white)),'sumEnergyRatio':float(worn.sum()/worn_white.sum())}
  result['runtimeFilesBytes']+=sum((folder/n).stat().st_size for n in ['worn-room.png']+[f'worn-basis-{i:02}.png' for i in range(12)])
 results.append(result)
output=args.output or LAB/'results'/'bake-validation.json';output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps({'model':'cabinet-0.1','method':'linear sRGB decoded PNG comparison','results':results},indent=2)+'\n')
for r in results:print(r['cabinet'],r['basisSumVsWhite'],'runtime bytes',r['runtimeFilesBytes'])
