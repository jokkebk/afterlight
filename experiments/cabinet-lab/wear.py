"""Deterministic, millimetre-scale handling marks for the Aster material bake.
Masks are authored in world XY, then evaluated on the actual cabinet surfaces.
Only damaged patches change color/roughness; intact finish and glass stay intact.
This is an appearance study, not measured aging or accumulated damage.
"""
import math
import bpy
import numpy as np


def wear_mask(seed):
 """RGB = shallow scratches, localized grime, chipped finish. No global tint."""
 rng=np.random.default_rng(seed)
 w,h=2048,1600
 mask=np.zeros((h,w,4),dtype=np.float32);mask[:,:,3]=1
 def stroke(channel,x,y,dx,dy,radius,strength):
  # Finite, antialiased capsules; every dimension is in millimetres.
  xa,xb=sorted((x,x+dx));ya,yb=sorted((y,y+dy))
  x0=max(0,int((xa-radius+210)/420*w)-1);x1=min(w,int((xb+radius+210)/420*w)+2)
  y0=max(0,int((ya-radius+165)/330*h)-1);y1=min(h,int((yb+radius+165)/330*h)+2)
  if x0>=x1 or y0>=y1:return
  yy,xx=np.mgrid[y0:y1,x0:x1];xx=(xx+.5)/w*420-210;yy=(yy+.5)/h*330-165
  t=np.clip(((xx-x)*dx+(yy-y)*dy)/max(dx*dx+dy*dy,.00001),0,1)
  d=np.sqrt((xx-x-t*dx)**2+(yy-y-t*dy)**2)
  if channel==0:
   radius=radius*(.25+.75*np.sin(np.pi*t)**.45)
   strength=strength*(.55+.45*np.sin(t*23+x)**2)
  elif channel==2:
   radius=radius*(.55+.45*np.sin(t*41+x)**2)
   strength=strength*(.65+.35*np.sin(t*29+y)**2)
  a=np.clip((radius+.12-d)/.24,0,1)*strength
  mask[y0:y1,x0:x1,channel]=np.maximum(mask[y0:y1,x0:x1,channel],a)
 # Sparse individual scrapes, with finite lengths and varied directions.
 for _ in range(430):
  x,y=rng.uniform([-201,-154],[201,154]);angle=rng.normal(-.35,.65)
  length=rng.uniform(1.5,12)
  stroke(0,x,y,math.cos(angle)*length,math.sin(angle)*length,rng.uniform(.10,.24),rng.uniform(.45,.95))
 # Small groups of parallel handling marks in exposed, visible cabinet regions.
 for x,y in [(-191,102),(188,-93),(-118,147),(79,-146),(-91,-126),(57,-108),(139,91),(173,26),(-170,-76)]:
  angle=rng.uniform(-.8,.3)
  for _ in range(10):
   length=rng.uniform(3,14)
   stroke(0,x+rng.normal(0,3),y+rng.normal(0,2),math.cos(angle)*length,math.sin(angle)*length,rng.uniform(.11,.28),rng.uniform(.55,1))
 # Interrupted chips along the exposed trim and walnut edges.
 for _ in range(90):
  side=rng.integers(4);edge=rng.choice([0,1])
  if side<2:
   x=rng.uniform(-179,179);y=(-1 if side==0 else 1)*(138 if edge else 152)
   dx=rng.uniform(1,7);dy=rng.normal(0,.35)
  else:
   x=(-1 if side==2 else 1)*(183 if edge else 198);y=rng.uniform(-131,131)
   dx=rng.normal(0,.35);dy=rng.uniform(1,7)
  stroke(2,x,y,dx,dy,rng.uniform(.3,.85),rng.uniform(.55,1))
 # Dirt collects around controls and the speaker border, rather than dimming
 # all of the enamel or metal. Broken lobes avoid clean drawn circles.
 for cx,cy in [(-145,-117),(-60,-117),(25,-117),(110,-117)]:
  for _ in range(22):
   a=rng.uniform(0,math.tau);r=rng.uniform(9.3,12.1)
   stroke(1,cx+math.cos(a)*r,cy+math.sin(a)*r,0,0,rng.uniform(.5,1.7),rng.uniform(.15,.55))
 for _ in range(100):
  x=rng.choice([141,174])+rng.normal(0,.65);y=rng.uniform(-63,84)
  stroke(1,x,y,0,rng.uniform(.4,3),rng.uniform(.25,.9),rng.uniform(.15,.55))
 # Pinpoint deposits and small irregular grime clusters, not a uniform wash.
 for _ in range(1500):
  x,y=rng.uniform([-200,-153],[200,153])
  stroke(1,x,y,0,0,rng.uniform(.12,.48),rng.uniform(.2,.75))
 for cx,cy in [(-173,129),(131,-91),(-177,-96),(174,87),(-179,-132),(176,-131)]:
  for _ in range(35):
   stroke(1,cx+rng.normal(0,2),cy+rng.normal(0,1.3),0,0,rng.uniform(.15,.7),rng.uniform(.3,.75))
 image=bpy.data.images.new('Localized handling masks '+str(seed),width=w,height=h,alpha=True,float_buffer=True)
 image.colorspace_settings.name='Non-Color';image.pixels.foreach_set(mask.ravel());image.pack()
 return image


def apply_wear():
 def color(hex):
  v=[int(hex[i:i+2],16)/255 for i in (0,2,4)]
  return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v]+[1]
 palettes={
  'Oiled walnut':('342719','bc956c'),
  'Satin champagne anodized aluminum':('4d4231','d3cbb8'),
  'Turned aluminum dial caps':('514c3c','dfdacb'),
  'Soft black enamel':('403929','9b9382'),
  'Charcoal molded insert':('474334','797969'),
  'Connector metal':('514831','d2cbbb')
 }
 # Reuse the same world-aligned marks across adjacent parts. Material response
 # supplies the difference between scratched lacquer, exposed wood and metal.
 mask=wear_mask(7309)
 for material in bpy.data.materials:
  if material.name not in palettes:continue
  stain,exposed=palettes[material.name];nt=material.node_tree;n=nt.nodes;link=nt.links.new;bs=n.get('Principled BSDF')
  geometry=n.new('ShaderNodeNewGeometry')
  mapping=n.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY_ADD';mapping.inputs[1].default_value=(1/.420,1/.330,0);mapping.inputs[2].default_value=(.5,.5,0);link(geometry.outputs['Position'],mapping.inputs[0])
  tex=n.new('ShaderNodeTexImage');tex.image=mask;tex.extension='CLIP';link(mapping.outputs[0],tex.inputs['Vector'])
  sep=n.new('ShaderNodeSeparateColor');link(tex.outputs['Color'],sep.inputs[0])
  def math_node(op,a,b):
   node=n.new('ShaderNodeMath');node.operation=op
   for socket,value in zip(node.inputs,(a,b)):
    if isinstance(value,(int,float)):socket.default_value=value
    else:link(value,socket)
   return node.outputs[0]
  # Dirt follows occlusion only where patch noise is strong. It does not alter
  # every recess uniformly or lift the brightness across the whole cabinet.
  cloud=n.new('ShaderNodeTexNoise');cloud.inputs['Scale'].default_value=900;cloud.inputs['Detail'].default_value=2;link(geometry.outputs['Position'],cloud.inputs['Vector'])
  patch=math_node('MULTIPLY',math_node('MAXIMUM',math_node('SUBTRACT',cloud.outputs['Fac'],.53),0),2)
  ao=n.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.003;ao.samples=16
  recess=math_node('MULTIPLY',math_node('SUBTRACT',1,ao.outputs['AO']),patch)
  dirt=math_node('MAXIMUM',sep.outputs['Green'],recess)
  abrasion=math_node('MAXIMUM',sep.outputs['Red'],sep.outputs['Blue'])
  base=n.new('ShaderNodeMixRGB');link(dirt,base.inputs[0]);base.inputs[2].default_value=color(stain)
  if bs.inputs['Base Color'].is_linked:link(bs.inputs['Base Color'].links[0].from_socket,base.inputs[1])
  else:base.inputs[1].default_value=bs.inputs['Base Color'].default_value
  scuff=n.new('ShaderNodeMixRGB');link(abrasion,scuff.inputs[0]);link(base.outputs[0],scuff.inputs[1]);scuff.inputs[2].default_value=color(exposed);link(scuff.outputs[0],bs.inputs['Base Color'])
  # Keep intact roughness. Only deposits and scratched patches become duller.
  rough=n.new('ShaderNodeMixRGB');link(math_node('MAXIMUM',dirt,abrasion),rough.inputs[0]);rough.inputs[1].default_value=(bs.inputs['Roughness'].default_value,)*3+(1,);rough.inputs[2].default_value=(.66,.66,.66,1);link(rough.outputs[0],bs.inputs['Roughness'])
  bump=n.new('ShaderNodeBump');bump.invert=True;bump.inputs['Strength'].default_value=.2;bump.inputs['Distance'].default_value=.00012;link(abrasion,bump.inputs['Height'])
  if bs.inputs['Normal'].is_linked:link(bs.inputs['Normal'].links[0].from_socket,bump.inputs['Normal'])
  link(bump.outputs['Normal'],bs.inputs['Normal'])
