"""Blender 4.5 offline front-mesh builder and camera-space lighting baker.
blender -b -t 6 --python experiments/cabinet-lab/build.py -- --model all
Authored sources + profiles are canonical; browser consumes only baked 2D assets.
"""
import bpy, math, json, argparse, sys, time, hashlib
from pathlib import Path
from mathutils import Vector
LAB=Path(__file__).resolve().parent
ROOT=LAB.parents[1]
p=argparse.ArgumentParser();p.add_argument('--model',default='all');p.add_argument('--stage',choices=['preview','all','basis'],default='all');p.add_argument('--samples',type=int,default=64);p.add_argument('--aspect',type=float);p.add_argument('--output',type=Path);p.add_argument('--worn',action='store_true')
args=p.parse_args(sys.argv[sys.argv.index('--')+1:] if __name__=='__main__' and '--' in sys.argv else [])
MM=.001

def color(hex):
 v=[int(hex[i:i+2],16)/255 for i in (0,2,4)]
 return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v]+[1]

def material(name,hex,rough=.55,grain=False,metal=0):
 m=bpy.data.materials.new(name);m.diffuse_color=color(hex);m.use_nodes=True;n=m.node_tree.nodes;bs=n.get('Principled BSDF');bs.inputs['Base Color'].default_value=color(hex);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 if grain:
  noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=4200;noise.inputs['Detail'].default_value=2;noise.inputs['Roughness'].default_value=.65
  bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.24;bump.inputs['Distance'].default_value=.00009;m.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height']);m.node_tree.links.new(bump.outputs['Normal'],bs.inputs['Normal'])
 return m

def mesh(name,verts,faces,mat,smooth=True):
 me=bpy.data.meshes.new(name);me.from_pydata([[v*MM for v in p] for p in verts],[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);me.materials.append(mat)
 for f in me.polygons:f.use_smooth=smooth
 return o

def contour(w,h,r,cx=0,cy=0,vertical=33):
 out=[];corners=[(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]
 for k,(sx,sy,start) in enumerate(corners):
  for j in range(17):
   a=math.radians(start+j*90/16);out.append((cx+sx*(w/2-r)+r*math.cos(a),cy+sy*(h/2-r)+r*math.sin(a)))
  nsx,nsy,na=corners[(k+1)%4];target=(cx+nsx*(w/2-r)+r*math.cos(math.radians(na)),cy+nsy*(h/2-r)+r*math.sin(math.radians(na)));last=out[-1]
  count=vertical if k%2 else 33
  for j in range(1,count):out.append(tuple(a+(b-a)*j/count for a,b in zip(last,target)))
 return out

def sweep(name,loops,mat):
 """Cross-section stations swept around corresponding rounded contours.
 Each station is [width,height,radius,z,centerX,centerY]. Different centers
 allow asymmetric faces; arbitrary mesh parts use the same bake path.
 """
 verts=[]
 for w,h,r,z,x,y in loops:verts.extend((a,b,z) for a,b in contour(w,h,r,x,y))
 n=196;faces=[]
 for k in range(len(loops)-1):
  for i in range(n):
   j=(i+1)%n;faces.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
 # Outer-to-inner contours give front-facing quads (normals +Z).
 o=mesh(name,verts,faces,mat,False);b=o.modifiers.new('Rim edge fillets','BEVEL');b.width=.35*MM;b.segments=3;b.limit_method='ANGLE';b.angle_limit=.25;o.modifiers.new('Weighted face normals','WEIGHTED_NORMAL');return o

def box(name,center,size,mat,bevel=.5):
 bpy.ops.mesh.primitive_cube_add(size=1,location=[v*MM for v in center]);o=bpy.context.object;o.name=name;o.dimensions=[v*MM for v in size];bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat)
 if bevel:
  b=o.modifiers.new('Molded edge','BEVEL');b.width=bevel*MM;b.segments=4
  o.modifiers.new('Face normals','WEIGHTED_NORMAL')
 return o

def fitted_recess(profile,mat):
 """One continuous bevel ending just in front of the curved tube.
 A constant-Z inner lip cuts through a spherical screen at different places;
 fit the lip to the same sphere instead of stacking planar recess rings.
 """
 t=profile['nativeTube'];cx,cy,cz=t['center'];R=t['radius']
 delta=profile['tube']['size'][0]-t['size'][0];lo,hi=profile['stretch']['horizontalZones'][0]
 def stretch(x):return x+delta*(max(0,min(1,(x-lo)/(hi-lo)))-.5)
 outer=contour(284,220,6,cx,cy);inner=contour(268,200,8,cx,cy)
 verts=[];stations=[0,.025,.075,.2,.5,.8,.95,1]
 for f in stations:
  for (ox,oy),(ix,iy) in zip(outer,inner):
   ox=stretch(ox);ix=stretch(ix)
   x=ox+(ix-ox)*f;y=oy+(iy-oy)*f
   lip=cz+math.sqrt(R*R-(ix-cx)**2-(iy-cy)**2)-R+.8
   verts.append((x,y,-.5+(lip+.5)*f))
 n=len(outer);faces=[]
 for k in range(len(stations)-1):
  for i in range(n):
   j=(i+1)%n;faces.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
 return mesh('Sphere-fitted screen recess',verts,faces,mat,True)

def cylinder(name,x,y,z,r,depth,mat):
 bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r*MM,depth=depth*MM,location=(x*MM,y*MM,z*MM));o=bpy.context.object;o.name=name;o.data.materials.append(mat);b=o.modifiers.new('Turned edge','BEVEL');b.width=.6*MM;b.segments=3;o.modifiers.new('Face normals','WEIGHTED_NORMAL');return o

def label(text,x,y,z,size,mat,align='LEFT'):
 curve=bpy.data.curves.new('Label '+text,'FONT');curve.body=text;curve.size=size*MM;curve.align_x=align;curve.extrude=.008*MM;curve.space_character=1.1;o=bpy.data.objects.new('Label '+text,curve);bpy.context.collection.objects.link(o);o.location=(x*MM,y*MM,z*MM);curve.materials.append(mat);return o

def fastener(x,y,z,metal,ink):
 cylinder('Countersunk screw',x,y,z,1.75,.48,metal)
 slot=box('Screw slot',(x,y,z+.25),(2.65,.42,.09),ink,.04)
 slot.rotation_euler.z=math.sin(x+y)*1.25

def tube(profile,mat):
 t=profile['tube'];w,h=t['size'];cx,cy,cz=t['center'];R=t['radius'];edge=contour(w,h,t['cornerRadius']);verts=[(cx,cy,cz)];uv=[(.5,.5)]
 # The curved glass extends beyond the scanned area on the compact Mac.
 rw,rh=t.get('rasterSize',t['size'])
 # Radial subdivision retains the complete rounded boundary without grid stair steps.
 for k in range(1,49):
  f=k/48
  for x,y in edge:
   x*=f;y*=f;z=cz+math.sqrt(R*R-x*x-(0 if t['shape']=='cylinder' else y*y))-R;verts.append((cx+x,cy+y,z));uv.append((x/rw+.5,y/rh+.5))
 n=len(edge);faces=[(0,1+i,1+(i+1)%n) for i in range(n)]
 for k in range(47):
  a=1+k*n;b=a+n
  for i in range(n):j=(i+1)%n;faces.append((a+i,b+i,b+j,a+j))
 o=mesh('Tube surface',verts,faces,mat);layer=o.data.uv_layers.new(name='ScreenUV')
 for poly in o.data.polygons:
  for li in poly.loop_indices:layer.data[li].uv=uv[o.data.loops[li].vertex_index]
 return o

def make(profile):
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 cream=material('Warm molded ABS','bcb8aa',.57,True);dark=material('Charcoal molded insert','282a27',.42,True);seam=material('Shadow gaps','171914',.7);ink=material('Printed charcoal','30312b',.65);white=material('Printed ivory','cbc8b8',.65);silver=material('Connector metal','aaa9a0',.28,False,.8)
 if profile['family']=='classic':
  {'dec-vt100':vt100,'adm-3a':adm,'mac-128k':mac}[profile['id']](profile)
 elif profile['id']=='commodore-1702':
  stipple(cream,'aa977c','d6c6ae',.72)
  stipple(dark,'24221e','443e36',.61)
  sweep('Complete outer housing',[(360,328,6,-18,0,0),(360,328,6,-4,0,0),(357,325,5,0,0,0),(346,267,4,0,0,22)],cream)
  sweep('Recess brush',[(346,267,4,-1,0,22),(342,263,4,1,0,22),(332,253,4,1,0,22),(326,247,5,-1,0,22),(299,226,10,-15,0,22),(286,214,13,-18,0,22),(278,208,14,-34,0,22)],dark)
  box('Lower control panel seam',(0,-130,0),(352,1.4,1.4),seam,.2)
  box('Cover shadow',(-26,-145,.3),(294,26,1),seam,.45)
  box('Closed adjustment cover',(-26,-145,1),(292,24,2.4),cream,1)
  for i in range(7):box('Grip rib',(-35+3*i,-139,2.6),(1.2,6,1.5),cream,.48)
  box('Badge rim',(-2,-112,.45),(115,18,1.3),silver,.5)
  box('Badge recess',(-2,-112,1),(113.5,16.5,.9),dark,.3)
  label('commodore',-51,-115,1.6,10,white)
  for i,h in enumerate(['e66d35','dfbb45','c3b940','7baa60','64b0bb','4389b7']):box('Rainbow stripe '+str(i),(37,-106-i*1.7,1.6),(20,1.2,.15),material('Stripe '+str(i),h),.1)
  label('VIDEO MONITOR',92,-111,1,3.1,ink);label('MODEL 1702',92,-115,1,3.1,ink)
  box('Power switch well',(157,-113,1),(20,14,3),seam,.7)
  box('Power rocker',(157,-113,3),(16,10.5,4),dark,.95).rotation_euler.x=-.19
  label('POWER',157,-124,1,3,ink,'CENTER')
  box('Front input trim',(153,-145,.55),(41,25,1.4),dark,.65)
  box('Input panel',(153,-145,1.1),(39,23,.9),cream,.4)
  for x,h,name in [(144,'c4b452','VIDEO'),(163,'d8d8cb','AUDIO')]:
   cylinder(name+' surround',x,-144,2,5.4,2,dark);cylinder(name+' metal',x,-144,3.4,4.2,1,silver);cylinder(name+' insulator',x,-144,4,3.3,.6,material(name+' collar',h));cylinder(name+' hole',x,-144,4.4,1.8,.2,seam);label(name,x,-154,1.6,2.6,ink,'CENTER')
  cylinder('Power ferrule',65,-112,1,2.7,1.5,dark)
  cylinder('Power lens',65,-112,1.9,1.9,1,material('Power green lens','89c84b',.18))
  for x in [-137,137]:box('Front foot',(x,-166,-9),(47,7,14),dark,1)
 elif profile['id']=='terminal-74':
  terminal(profile,cream,dark,seam)
 elif profile['id']=='aster-73':
  aster(profile,dark,seam,ink,white,silver)
 else:
  stipple(cream,'a9a392','d6d3c4',.63)
  sweep('Complete outer housing',[(360,300,16,-24,0,0),(360,300,16,-8,0,0),(356,296,14,1,0,0),(348,288,12,4,0,0),(334,274,10,4,0,0),(328,268,9,1,0,0)],cream)
  sweep('Inset perimeter joint',[(328,268,9,.8,0,0),(326,266,9,-.5,0,0)],seam)
  # The broad right face is part of this planar insert, beside the opening.
  # It is not a raised box laid across the sloping screen surround.
  sweep('Flush face and control panel',[(326,266,9,-.5,0,0),(284,220,6,-.5,-17,4)],cream)
  fitted_recess(profile,cream)
  box('Identification socket',(144,94,-.14),(21,33,.8),dark,.34)
  plate=material('Satin nameplate','cccbc4',.38,False,.34)
  box('Identification badge',(144,94,.31),(19.6,31.5,.7),plate,.3)
  label('IBM',144,100,.71,7.6,ink,'CENTER')
  for i in range(7):box('Negative stripe',(144,100.51+i*.7,.78),(16,.24,.05),plate,.01)
  for i,line in enumerate(['Personal','Computer','Color Display']):
   label(line,136,96-i*3,.74,2.22,ink)
  for x,h in [(139,'d55340'),(144,'398347'),(149,'3759a4')]:box('Badge stripe',(x,84,.76),(4,2,.15),material('Badge '+h,h),.1)
  cylinder('Power bezel',144,14,.1,2.45,1.4,dark)
  cylinder('Power LED',144,14,.9,1.7,.9,material('LED green','73af4a',.2))
  for id,y in [('upper-dial',-15),('middle-dial',-48),('lower-dial',-81)]:
   cylinder(id+' socket',144,y,.5,8.5,2,seam);cylinder(id,144,y,5,7,8,dark)
   for k in range(24):
    a=k*math.tau/24;box(id+' knurl '+str(k),(144+6.8*math.cos(a),y+6.8*math.sin(a),5),(.55,.55,5),dark,.15)
   cylinder(id+' cap',144,y,9,5.9,.55,dark)
   for k in range(11):
    a=-2.4+k*.48
    o=box(id+' graduation',(144+10*math.sin(a),y+10*math.cos(a),-.4),(.38,1.8 if k%5==0 else .92,.1),ink,.04)
    o.rotation_euler.z=-a
   label({'upper-dial':'INTENSITY','middle-dial':'CONTRAST','lower-dial':'BRIGHTNESS'}[id],144,y-14,-.32,2.48,ink,'CENTER')
   # Indicator rendered dynamically; mesh remains rotationally symmetric.
  for x in [-134,134]:box('Foot',(x,-151,-17),(42,8,22),dark,1)
 glass=material('Neutral grey faceplate','413e42',.24) if profile['id']=='mac-128k' else material('Black glass','07100d',.16)
 glass.node_tree.nodes.get('Principled BSDF').inputs['IOR'].default_value=1.52
 screen=tube(profile,glass)
 return screen

def terminal(profile,cream,dark,seam):
 # 1084-inspired upper-frame cross-section mirrored around the horizontal axis.
 # Continuous moldings and physical shadow gaps, without a separate lower panel.
 plastic=material('Terminal fine stippled ABS','b8b7ac',.63,True)
 n=plastic.node_tree.nodes;links=plastic.node_tree.links;bs=n.get('Principled BSDF')
 grain=n.get('Noise Texture');grain.inputs['Scale'].default_value=3100
 bump=n.get('Bump');bump.inputs['Strength'].default_value=.38;bump.inputs['Distance'].default_value=.00012
 # Restrained broad mottling keeps the plastic from looking like a flat CGI fill.
 noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=85;noise.inputs['Detail'].default_value=3
 ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=color('afaea3');ramp.color_ramp.elements[1].color=color('bfbbb0')
 links.new(noise.outputs['Fac'],ramp.inputs[0]);links.new(ramp.outputs[0],bs.inputs['Base Color'])
 inset=material('Terminal satin inner slope','93948a',.54,True)
 printing=material('Terminal faded technical ink','64695f',.78)
 sweep('Terminal outer shell',[(380,300,5,-65,0,0),(380,300,5,-5,0,0),(379,299,4.5,-1,0,0),(376,296,3.5,1.4,0,0),(369,289,3,1.4,0,0),(368,288,3,-1.1,0,0)],plastic)
 sweep('Terminal continuous perimeter shadow seam',[(369,289,3,-.6,0,0),(365,285,3,-.6,0,0)],seam)
 sweep('Terminal inset face molding',[(365.7,285.7,3,-.8,0,0),(364.5,284.5,3,.7,0,0),(342,262,5,.7,0,0),(338,258,6,-1.2,0,0)],plastic)
 t=profile['tube'];cx,cy,cz=t['center'];R=t['radius']
 outer=contour(338,258,6,cx,cy);inner=contour(311,231.5,18,cx,cy);verts=[]
 for f in [0,.035,.12,.32,.65,.9,1]:
  for (ox,oy),(ix,iy) in zip(outer,inner):
   lip=cz+math.sqrt(R*R-(ix-cx)**2-(iy-cy)**2)-R+.8
   verts.append((ox+(ix-ox)*f,oy+(iy-oy)*f,-1.2+(lip+1.2)*f))
 n=len(outer);faces=[]
 for k in range(6):
  for i in range(n):j=(i+1)%n;faces.append((k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i))
 mesh('Terminal recessed satin bezel',verts,faces,inset,True)
 # Small silk-screen legends are physical surface marks, never UI controls.
 box('Terminal enamel plate',(-126,-135,1),(67,9,1.3),dark,.55)
 box('Terminal orange flag',(-154,-135,1.78),(5,5,.34),material('Service orange','dc672c'),.1)
 label('VIDEO TERMINAL',-146,-136.6,1.8,4.6,cream)
 label('01 / MONOCHROME',156,134.2,1.0,2.45,printing,'RIGHT')
 for i in range(25):
  x=-149+i*3.3
  box('Vent rebate',(x,135,1),(1.77,6,.72),inset,.34)
  box('Vent baffle',(x,135,1.4),(1.13,5.3,.2),dark,.09)
 label('ON LINE',109,-136.3,1,3.4,printing,'RIGHT')
 cylinder('Lamp collar',114,-135,1,2.55,1.2,dark)
 cylinder('Lamp filter',114,-135,1.9,1.77,1.2,material('Lime filter','b0d873',.19))
 for x in [-174,174]:
  for y in [-134,134]:
   fastener(x,y,1,printing,seam)
 for x in [-137,137]:box('Terminal hidden foot',(x,-151,-33),(42,7,40),seam,1.8)

def aster(profile,dark,seam,ink,white,silver):
 # A complete shallow front assembly, deliberately fictional. The exposed
 # side grain, turned knobs, louvers and recessed curved lip are real geometry.
 wood=material('Oiled walnut','68432b',.38)
 n=wood.node_tree.nodes;links=wood.node_tree.links;bs=n.get('Principled BSDF')
 tex=n.new('ShaderNodeTexCoord');mapping=n.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY';mapping.inputs[1].default_value=(5,240,8);links.new(tex.outputs['Generated'],mapping.inputs[0])
 noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=2.8;noise.inputs['Detail'].default_value=3;links.new(mapping.outputs[0],noise.inputs['Vector'])
 ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.18;ramp.color_ramp.elements[0].color=color('28170e');ramp.color_ramp.elements[1].position=.82;ramp.color_ramp.elements[1].color=color('a16a40');links.new(noise.outputs['Fac'],ramp.inputs[0]);links.new(ramp.outputs[0],bs.inputs['Base Color'])
 bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.13;bump.inputs['Distance'].default_value=.00012;links.new(noise.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs[0],bs.inputs['Normal'])
 gold=material('Satin champagne anodized aluminum','b6a383',.36,True,.65)
 black=material('Soft black enamel','151a18',.43,True)
 dial=material('Turned aluminum dial caps','b5b0a0',.3,False,.8)
 sweep('Walnut enclosure',[(400,310,17,-75,0,0),(400,310,17,-9,0,0),(398,308,16,1,0,0),(372,282,9,2,0,0),(367,277,7,-3,0,0)],wood)
 sweep('Metal perimeter trim',[(369,279,8,-1,0,0),(367,277,7,2,0,0),(362,272,6,2,0,0),(360,270,6,-1,0,0)],gold)
 sweep('Enamel face with offset aperture',[(361,271,6,-1,0,0),(312,237,30,-1,-21,14)],black)
 # Continuous lip matched to the sphere, maintaining a positive glass gap.
 t=profile['tube'];cx,cy,cz=t['center'];R=t['radius'];outer=contour(312,237,30,cx,cy);inner=contour(290,215,27,cx,cy);verts=[]
 for f in [0,.05,.15,.4,.7,.9,1]:
  for (ox,oy),(ix,iy) in zip(outer,inner):
   lip=cz+math.sqrt(R*R-(ix-cx)**2-(iy-cy)**2)-R+.8
   verts.append((ox+(ix-ox)*f,oy+(iy-oy)*f,-1+(lip+1)*f))
 count=len(outer);faces=[]
 for k in range(6):
  for i in range(count):j=(i+1)%count;faces.append((k*count+i,k*count+j,(k+1)*count+j,(k+1)*count+i))
 mesh('Aster sphere-fitted recess',verts,faces,dark,True)
 # Flush inset strip: front plane at -0.8 mm, behind the continuous gold rim.
 box('Champagne control panel',(0,-117,-1.8),(356,32,2),gold,.35)
 box('Control panel top reveal',(0,-100.7,-1),(354,.6,.2),seam,.1)
 for c,title in zip(profile['controls'],['TEXTURE','GRAIN','ROLL','WEAVE']):
  x,y,z=c['center'];r=c['radius']
  cylinder(title+' socket',x,y,0,r+1.5,1.5,seam)
  cylinder(title+' knurled skirt',x,y,3,r,5,black)
  for k in range(40):
   a=k*math.tau/40;box(title+' knurl '+str(k),(x+(r-.2)*math.cos(a),y+(r-.2)*math.sin(a),3),(.35,.35,3),silver,.08)
  cylinder(title+' metal cap',x,y,6.6,r-1,3.2,dial)
  cylinder(title+' inset',x,y,8.2,r-2,.35,gold)
  for k in range(11):
   a=-2.4+k*4.8/10;xx=x+12*math.sin(a);yy=y+12*math.cos(a)
   o=box(title+' scale '+str(k),(xx,yy,-.65),(.3,1.2 if k%5 else 1.8,.1),ink,.04);o.rotation_euler.z=-a
  label(title,x+17,y-.3,-.6,3.3,ink)
  label('0   —   10',x+17,y-5.2,-.6,2,ink)
 # Right-hand fabric speaker recess, covered by individual metal slats.
 box('Speaker trim',(158,11,-.2),(33,149,1.5),gold,.68)
 box('Speaker well',(158,11,.45),(31,147,1),seam,.45)
 bronze=material('Bronzed grille','78624a',.41,True,.48)
 for x in range(146,172,3):box('Speaker backing',(x,11,1.1),(.48,140,.55),dark,.18)
 for y in range(-57,81,4):
  box('Speaker horizontal louver',(158,y,2.25),(28,1.45,2.6),bronze,.54).rotation_euler.x=-.35
 for x in [-171,171]:fastener(x,-118,-.42,dial,seam)
 box('Maker plaque',(158,108,-.2),(33,23,1.4),gold,.8)
 label('ASTER',158,108,.6,7.3,ink,'CENTER');label('73 / MONITOR',158,102,.6,2.64,ink,'CENTER')
 label('SOLID STATE',158,-70,1.5,1.8,white,'CENTER')
 cylinder('Amber jewel bezel',158,-86,2,3.4,3,gold)
 cylinder('Amber pilot jewel',158,-86,4,2.4,1.5,material('Amber pilot glass','eaa14a',.2))
 for x in [-167,167]:
  box('Rubber foot',(x,-156,-33),(38,10,46),black,3)

def surface(name,rings,mat,smooth=True):
 """Join matching rings with explicit normals along the molded profile."""
 n=len(rings[0])
 faces=[]
 for k in range(len(rings)-1):
  for i in range(n):
   a=k*n+i;b=k*n+(i+1)%n
   faces.append((a,b,b+n,a+n))
 return mesh(name,[p for ring in rings for p in ring],faces,mat,smooth)

def rim(w,h,r,z,x=0,y=0,vertical=33):
 return [(a,b,z) for a,b in contour(w,h,r,x,y,vertical)]

def aperture(p,outer,mat,roll=.05):
 """An eased transition into the tube. Match the last ring to the actual
 sphere, including the corners, so the reveal cannot cut through the glass."""
 t=p['tube'];x,y,z=t['center'];w,h=t['size'];R=t['radius']
 lip=[]
 bow={'adm-3a':6,'mac-128k':2.3,'dec-vt100':1.4}[p['id']]
 for a,b in contour(w-5,h-5,t['cornerRadius']-2,x,y,VT_STEPS if p['id']=='dec-vt100' else 33):
  b-=bow*(2*(a-x)/w)**2*(2*(b-y)/h)
  lip.append((a,b,z+math.sqrt(R*R-(a-x)**2-(b-y)**2)-R+.8))
 rings=[]
 for f in [0,.025,.065,.14,.28,.46,.66,.85,.96,1]:
  # Low initial gradient across the crown, steeper at the glass.
  g=f*(1-roll+roll*f)
  rings.append([(a+(u-a)*f,b+(v-b)*f,c+(d-c)*g)
                for (a,b,c),(u,v,d) in zip(outer,lip)])
 surface('Tube reveal '+p['id'],rings,mat)

def adm(p):
 ice=material('Ice blue textured thermoplastic','c6d6d7',.51,True)
 blue=material('Ocean blue lower molding','396383',.49,True)
 # The chin runs forward into the keyboard deck. Side rails turn in towards
 # the crown. Each cross-section also bows slightly along its upper edge.
 def hood(w,h,r,z,arch,splay):
  return [(a*(1-splay*b/h),b-arch*(2*a/w)**2*max(0,2*b/h),
           z-9*(2*a/w)**2-6*max(0,2*b/h)**2+15*max(0,-2*b/h)**3)
          for a,b in contour(w,h,r,0,4)]
 shell=[hood(*station) for station in [
  (386,288,30,-115,15,.07),(384,289,26,-32,15,.07),
  (382,287,24,-8,15,.07),(380,285,22,-2,15,.07),
  (376,281,20,1,14,.07),(370,275,19,2,14,.07),(362,267,19,1,13,.07)]]
 surface('Clamshell rolled perimeter',shell,ice)
 aperture(p,shell[-1],ice,.75)
 box('Blue base',(0,-130,-49),(390,39,55),blue,11)
 # The contrast control now travels with the live keyboard deck.

# The bend crosses the long sides of every contour, not just the stations
# across the brow. Give the cheek, insert and tube lip matching topology.
VT_STEPS=165
def vt100(p):
 putty=material('DEC ivory','d7cfba',.56,True)
 coal=stipple(material('Graphite shroud','272429',.38,True),'211f23','322f33',.61,.21)
 shadow=material('Undercut','121215',.69)
 bone=material('White transfer','f6edda',.44)
 red=material('Red transfer','dc4736',.4)
 # Ivory moulding and charcoal insert have concentric quarter-rounds.
 # Continue both curves over the top, well past the visible tangent.
 def roll(x,y,z):
  if y<134:return (x,y,z-15*(max(0,(-y-82)/27)**2))
  a=min(math.pi/2,(y-134)/28)
  return (x,134+(28+z)*math.sin(a),-28+(28+z)*math.cos(a)-max(0,y-134-14*math.pi))
 def panel(w,bottom,rear,r,z,x):
  return [roll(a,b,z) for a,b in contour(w,rear-bottom,r,x,(rear+bottom)/2,VT_STEPS)]
 # Cap the top at the rear. Short sides of the radiused contours remain
 # sampled on the curved portion, with narrow fillets left and right.
 case=panel(458,-107,380,12,0,0)
 outer=panel(311,-72,271,17,.04,-64)
 surface('Rolled top and ivory cheeks',[
  panel(462,-112,384,13,-8,0),panel(461,-111,383,13,-3,0),
  panel(460,-110,382,12,-.8,0),case]+[
   panel(458-147*f,-107+35*f,380-109*f,12+5*f,0,-64*f)
   for f in [i/48 for i in range(1,48)]]+[outer],putty)
 def hood(w,bottom,rear,r,z):
  return panel(w,bottom,rear,r,z,-64)
 surface('Fine edge reveal',[outer,hood(309,-71,270,16,-.7)],shadow)
 edge=[hood(*s) for s in [(309,-71,270,16,-1),(308,-70.5,269,16,1.3),
        (306,-69.5,268,16,2.5),(302,-67.5,266,16,3.2)]]
 # Extra stations across the rolled brow prevent a faceted silhouette.
 for f in [i/128 for i in range(1,129)]:
  edge.append(hood(302-18*f,-67.5+3.5*f,266-131*f,16-4*f,3.2))
 surface('Wraparound charcoal brow',edge,coal)
 lip=rim(276,194,10,3,-64,36,VT_STEPS)
 surface('Raised graphite reveal',[edge[-1],rim(281,197,11,4.6,-64,35.5,VT_STEPS),
         rim(279,196,10,4.9,-64,36,VT_STEPS),lip],coal)
 aperture(p,lip,coal,.19)
 box('Horizontal parting line',(0,-96,-2),(452,.75,2.4),shadow,.3)
 box('Plinth shadow',(0,-101,-41),(418,15,37),shadow,4)
 box('Set-back base',(0,-113,-57),(421,35,55),putty,4)
 box('Base foot',(0,-131,-60),(396,6,47),coal,1.8)
 # Individual reverse-printed blocks on a separate badge.
 box('Model badge',(163,-42,.6),(78,17,1.8),coal,1)
 for i,ch in enumerate('digital'):
  x=130.6+i*5.55
  box('Badge tile '+ch,(x,-42,1.6),(5.12,10,.4),bone,.1)
  o=label(ch,x,-44.3,1.9,8.5,shadow,'CENTER');o.scale.x=.83
 label('VT100',185,-45,1.9,10.2,red,'CENTER')

def mac_badge(x,y):
 # Cut the six bands to a common silhouette, with a separate embossed leaf.
 colors=['5eaf50','f7bd33','ef872c','d54138','99509b','3095cc']
 curves=[0,.16,.34,.54,.73,.92,1]
 for i,h in enumerate(colors):
  ink=material('Badge enamel '+str(i),h,.31)
  def section(t):
   half=5.3*math.sqrt(max(0,1-((t-.415)/.63)**2))
   notch=2.35*math.sqrt(max(0,1-((t-.34)/.223)**2))
   return [(x-half,y+4.2-9.5*t,-1.08),(x+half-notch,y+4.2-9.5*t,-1.08)]
  verts=[]
  for j in range(13):
   t=curves[i]+j*(curves[i+1]-curves[i])/12
   for a,b,c in section(t):
    verts.append((a,b,c))
  mesh('Enamel band',verts,[(j,j+2,j+3,j+1) for j in range(0,24,2)],ink,False)
  if i in (0,5):
   for s in (-1,1):
    cx=x+s*(2.1 if i==0 else 1.65);cy=y+(4.05 if i==0 else -5.1)
    pts=[(cx+(2 if i==0 else 1.6)*math.cos(j*math.pi/16),
          cy+(.88 if i==0 else .6)*math.sin(j*math.pi/16),-1.08) for j in range(32)]
    mesh('Badge lobe',[(x,y,-1.06) for x,y,z in pts],[tuple(range(32))],ink,False)
  if i==0:
   leaf=[(x+a,y+b,-1.06) for a,b in [(0,4.65),(1.38,4.95),(2.42,5.81),(2.96,7.39),(1.74,7.14),(.48,6.13)]]
   mesh('Badge leaf',leaf,[tuple(range(6))],ink,False)

def planar(name,outline,holes,mat):
 """Triangulate a face around the actual cut-outs, without coplanar decals."""
 from mathutils.geometry import tessellate_polygon
 rings=[[Vector(p) for p in outline]]+[[Vector(p) for p in reversed(h)] for h in holes]
 triangles=tessellate_polygon(rings)
 return mesh(name,[v for ring in rings for v in ring],triangles,mat,False)

def mac_roof(beige,buff):
 vent=material('Vent interior','756952',.8)
 # Banks of transverse vents flank the moulded carrying recess.
 box('Housing top',(0,144,-72),(239,15.8,113),beige,5)
 box('Rear cover seam',(0,151.8,-23),(230,.6,1.15),buff,.2)
 for sign in (-1,1):
  x=sign*79
  box('Vent bank',(x,148,-128),(69,9,175),beige,3.8)
  for j in range(24):
   box('Vent slot',(x,152.6,-53-j*6.4),(55,.35,1.8),vent,.16)
  box('Handle cheek',(sign*48,145,-145),(9,15,113),beige,4)
 box('Finger recess',(0,137,-176),(106,12,105),beige,4)
 box('Outer roof',(0,141,-150),(237,19,152),beige,6)
 box('Carrying grip',(0,146,-113),(115,13.7,30),beige,6)

def mac_drive(beige,shadow,jack):
 # Eight short arcs with common station counts. A gently curved lead-in
 # flows into the wider finger notch. The eject pinhole belongs to its wall.
 def path(x0,x1,x2,thin,wide,z):
  points=[(x0,thin),(x1,thin),(x1,wide),(x2,wide),(x2,-wide),(x1,-wide),(x1,-thin),(x0,-thin)]
  ring=[]
  for i,(x,y) in enumerate(points):
   r=min(1.7 if i in (2,3,4,5) else .92,(wide-thin)*.32)
   def towards(a,b):
    s=r/math.hypot(a-x,b-y)
    return x+(a-x)*s,y+(b-y)*s
   a,b=towards(*points[i-1]);c,d=towards(*points[(i+1)%8])
   for j in range(9):
    t=j/8;u=1-t
    ring.append((u*u*a+2*u*t*x+t*t*c,u*u*b+2*u*t*y+t*t*d-76,z))
  return ring[::-1]
 rings=[path(-12,54,94,5,10,0),path(-11.5,54.4,93.7,4.9,9.95,-.06),
        path(-10,55.3,92.9,4.55,9.6,-.52),path(-4,60,89,2.35,7.1,-3.3),
        path(-3.6,60.3,88.6,2.14,6.85,-3.76),path(-3.4,60.4,88.5,2.1,6.8,-4.4)]
 surface('Swept disk insertion ramp',rings,beige)
 inside=path(-3.4,60.4,85,2.1,5.25,-4.42)
 surface('Recessed drive face',[rings[-1],inside],beige,False)
 surface('Throat',[inside,path(-3.4,60.4,85,2.1,5.25,-9)],jack,False)
 box('Drive interior',(40,-76,-10),(99,15,2),shadow,.4)
 box('Felt',(34,-77.4,-7.3),(87,1.3,1),jack,.3)
 box('Drive latch',(80,-76,-6.9),(5,3,1.7),jack,.4)
 cylinder('Eject ferrule',86.9,-79.2,-4.3,1.04,.26,jack)
 cylinder('Manual eject hole',86.9,-79.2,-4.13,.77,.24,shadow)
 return rings[0]

def stipple(mat,low,high,pitch=.52,strength=.34):
 # Use object coordinates in metres. Generated coordinates stretch grain
 # across a thin part and make planar faces almost perfectly uniform.
 n=mat.node_tree.nodes;link=mat.node_tree.links.new
 grain=n.get('Noise Texture');bs=n.get('Principled BSDF');bump=n.get('Bump')
 link(n.new('ShaderNodeTexCoord').outputs['Object'],grain.inputs['Vector'])
 grain.inputs['Scale'].default_value=1000/pitch
 grain.inputs['Detail'].default_value=1.8
 ramp=n.new('ShaderNodeValToRGB')
 for element,pos,tone in zip(ramp.color_ramp.elements,[.22,.78],[low,high]):
  element.position=pos;element.color=color(tone)
 link(grain.outputs['Fac'],ramp.inputs[0]);link(ramp.outputs[0],bs.inputs['Base Color'])
 bump.inputs['Strength'].default_value=strength;bump.inputs['Distance'].default_value=.00011
 return mat

def mac(p):
 beige=stipple(material('Warm Macintosh beige','cfc2ac',.61,True),'b9aa94','ddd2bf',.64,.34)
 buff=material('Satin recess','93846e',.6,True)
 shadow=material('Disk drive interior','141312',.66)
 jack=material('Jack insulator','2e2925',.41)
 mac_roof(beige,buff)
 sweep('Bevelled compact housing',[(246,280,8,-95,0,12),(246,280,8,-12,0,12),
       (245,279,7,-9,0,12),(235,254,5,0,0,11)],beige)
 outer=rim(235,254,5,0,0,11);inner=rim(206,153,3,0,0,39)
 drive=mac_drive(beige,shadow,jack)
 badge=rim(16.2,16.2,2,0,-94,-94)
 planar('Compact display face',outer,[inner,drive,badge],beige)
 aperture(p,inner,beige,.13)
 surface('Recessed badge surround',[badge,rim(15.6,15.6,1.9,-.35,-94,-94),
         rim(15,15,1.8,-2,-94,-94)],beige)
 box('Inset badge',(-94,-94,-2),(14.95,14.95,1.35),material('Badge surround','d1c5b0',.41),1.2)
 mac_badge(-94,-94)
 box('Inset plinth',(0,-134,-29),(235,36,37),beige,4)
 box('Keyboard connector inset',(77,-134,-10.3),(38,15,1),buff,1)
 box('Connector face',(77,-133,-9.6),(35,12.5,1.4),beige,1)
 box('Modular port',(88,-133,-8.4),(9.8,9,1.5),jack,.7)
 box('Socket',(88,-133,-7.7),(7.7,7,.6),shadow,.5)
 for i in range(4):box('Port contact',(86.5+i,-135.4,-7.3),(.28,1.5,.4),buff,.09)
 for j in range(3):
  for i in range(8):box('Keyboard pictogram',(64+i,-134+j,-8.7),(.7,.74,.5),buff,.1)
 cylinder('Brightness emboss',-88,-134,-10.2,3.2,.9,buff)
 cylinder('Brightness center',-88,-134,-9.7,2.65,.7,beige)
 for i in range(8):
  a=i*math.pi/4
  o=box('Sun ray',(-88+4.6*math.cos(a),-134+4.6*math.sin(a),-10.1),(1.7,.45,.9),buff,.1);o.rotation_euler.z=a

def area(name,loc,power,size,target=(0,0,0),tint=(1,1,1)):
 data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=size;data.color=tint;o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();return o

def setup(profile):
 sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=args.samples;sc.cycles.use_denoising=True;sc.cycles.seed=1702;sc.cycles.max_bounces=6;sc.cycles.diffuse_bounces=3;sc.cycles.glossy_bounces=3
 sc.render.dither_intensity=0;sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.color_depth='8';sc.view_settings.view_transform='Standard';sc.view_settings.look='None';sc.view_settings.exposure=0;sc.view_settings.gamma=1
 sc.world=bpy.data.worlds.new('Studio environment');sc.world.use_nodes=True;sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.7,.8,1,1);sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.13
 camera=bpy.data.cameras.new('Fixed front camera');o=bpy.data.objects.new('Fixed front camera',camera);bpy.context.collection.objects.link(o);D=profile['camera']['distance'];eye=profile['camera'].get('eyeY',0);aim=profile['camera'].get('aimY',0)
 o.location=(0,eye*MM,D*MM);camera.shift_y=(aim-eye)/profile['camera']['viewWidth'];camera.type='PERSP';camera.sensor_fit='HORIZONTAL';camera.sensor_width=36;camera.lens=D*36/profile['camera']['viewWidth'];camera.clip_start=.01;camera.clip_end=10;sc.camera=o
 if profile['id']=='mac-128k':
  # Side-lit ABS. Keep the horizontal vent banks out of the key light
  # and leave enough headroom for bounce from a white Finder window.
  lights=[area('Window',(-.48,.21,.49),5.8,.41,tint=(1,.965,.91)),
          area('Wall return',(.52,.06,.65),1.05,.72,tint=(.87,.91,1)),
          area('Ceiling return',(-.22,.68,-.08),.67,.88,tint=(1,.945,.86))]
 elif profile['family']!='classic':
  lights=[area('Softbox',(-.44,.34,.5),6,.42,tint=(1,.95,.89)),area('Fill',(.45,.09,.59),1.75,.65,tint=(.84,.91,1)),area('Strip',(.12,.58,.08),1.8,.42)]
 else:
  lights=[area('Large softbox',(-.35,.48,.55),5,.45,tint=(1,.94,.85)),area('Cool fill',(.45,.15,.45),2,.5,tint=(.78,.88,1)),area('Top strip',(0,.55,.1),3,.35)]
 # Four subdivisions across the broad faces are unnecessary: mesh interpolation
 # plus bevel normals preserve flat areas; Cycles supplies visibility and bounce.
 return sc,lights

def render(sc,path,w,h,samples=None):
 if args.worn:path=path.with_name('worn-'+path.name)
 sc.render.resolution_x=w;sc.render.resolution_y=h;sc.render.resolution_percentage=100;sc.render.filepath=str(path)
 if samples is not None:sc.cycles.samples=samples
 bpy.ops.render.render(write_still=True)

def run(id):
 profile=json.loads((LAB/'profiles'/f'{id}.json').read_text());profile['nativeTube']=json.loads(json.dumps(profile['tube']));profile['nativeFrontSize']=profile['frontSize'][:];delta=0
 if (profile['family']=='classic' or id in ['aster-73','terminal-74']) and args.aspect is not None:raise ValueError('This cabinet supports only its authored 4:3 aperture.')
 if args.aspect is not None:
  if not 1<=args.aspect<=2.4:raise ValueError('Aspect study must be between 1 and 2.4.')
  delta=profile['tube']['size'][1]*args.aspect-profile['tube']['size'][0];profile['tube']['size'][0]+=delta;profile['frontSize'][0]+=delta;profile['camera']['viewWidth']=round(profile['camera']['viewWidth']+delta);profile['id']+=f'-aspect-{args.aspect:.3f}';profile['title']+=' / authored aspect variant'
  if math.hypot(*[x/2 for x in profile['tube']['size']])>=profile['tube']['radius']:raise ValueError('Tube radius cannot contain the requested dimensions.')
 out=(args.output or LAB/'../../lib/crt/cabinets/assets')/profile['id'];out.mkdir(parents=True,exist_ok=True);scratch=ROOT/'.build'/'cabinets'/id;scratch.mkdir(parents=True,exist_ok=True)
 screen=make(profile)
 if args.worn:
  if not profile.get('wear'):raise ValueError('This cabinet has no authored wear endpoint.')
  sys.path.insert(0,str(LAB));from wear import apply_wear
  apply_wear()
 if delta:
  lo,hi=profile['stretch']['horizontalZones'][0]
  def warp(x):return x+delta*(max(0,min(1,(x-lo)/(hi-lo)))-.5)
  for o in bpy.context.scene.objects:
   if o==screen or o.name=='Sphere-fitted screen recess':continue
   if o.type=='MESH':
    inv=o.matrix_world.inverted()
    for v in o.data.vertices:
     world=o.matrix_world@v.co;world.x=warp(world.x/MM)*MM;v.co=inv@world
   elif o.type=='FONT':o.location.x=warp(o.location.x/MM)*MM
  for c in profile['controls']:c['center'][0]=warp(c['center'][0])
  for m in profile['mounts']:
   x=m['center'][0];w=m['size'][0];a,b=warp(x-w/2),warp(x+w/2);m['center'][0]=(a+b)/2;m['size'][0]=b-a
 sc,lights=setup(profile);BW,BH=round(profile['camera']['viewWidth']),round(profile['camera']['viewHeight']);scale=6 if id=='mac-128k' else 4;W,H=BW*scale,BH*scale;started=time.time()
 bpy.ops.wm.save_as_mainfile(filepath=str(scratch/'front.blend'))
 if args.stage!='basis':render(sc,out/'room.png',W,H,args.samples)
 if args.stage!='basis' and not args.worn:
  # A camera coverage mask: emission white on the glass, black on every other
  # surface. Replaces materials only for this pass, avoiding room contamination.
  white=bpy.data.materials.new('Mask white');white.use_nodes=True;nt=white.node_tree;nt.nodes.clear();em=nt.nodes.new('ShaderNodeEmission');nt.links.new(em.outputs[0],nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
  black=bpy.data.materials.new('Mask black');black.use_nodes=True;nt=black.node_tree;nt.nodes.clear();em=nt.nodes.new('ShaderNodeEmission');em.inputs[0].default_value=(0,0,0,1);nt.links.new(em.outputs[0],nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
  saved=[]
  for o in list(sc.objects):
   if o.type in ['MESH','FONT']:
    saved.append((o,list(o.data.materials)));o.data.materials.clear();o.data.materials.append(white if o==screen else black)
  sc.render.image_settings.color_mode='RGB';sc.cycles.use_denoising=False;render(sc,out/'screen-mask.png',W,H,16);sc.cycles.use_denoising=True;sc.render.image_settings.color_mode='RGBA'
  for o,mats in saved:o.data.materials.clear();[o.data.materials.append(m) for m in mats]
  # Export a tangible mesh. Blender procedural material nodes remain in the
  # reproducible authoring script; GLB carries geometry and basic PBR values.
  bpy.ops.object.select_all(action='DESELECT')
  for o in sc.objects:
   if o.type in ['MESH','FONT']:o.select_set(True)
  bpy.ops.export_scene.gltf(filepath=str(out/'front.glb'),use_selection=True,export_apply=True,export_yup=False)
 if args.stage!='preview':
  sc.render.image_settings.color_mode='RGB'
  sc.world.node_tree.nodes.get('Background').inputs[1].default_value=0
  for light in lights:light.hide_render=True
  screen.visible_camera=False
  # Each screen patch is an independent unit-radiance emitter. Real mesh
  # visibility and up to three diffuse bounces are included in every response.
  mat=bpy.data.materials.new('Screen basis emitter');mat.use_nodes=True;n=mat.node_tree.nodes;n.clear();links=mat.node_tree.links;uv=n.new('ShaderNodeTexCoord');sep=n.new('ShaderNodeSeparateXYZ');links.new(uv.outputs['UV'],sep.inputs[0]);tests=[]
  for axis in range(2):
   lo=n.new('ShaderNodeMath');lo.operation='GREATER_THAN';hi=n.new('ShaderNodeMath');hi.operation='LESS_THAN';links.new(sep.outputs[axis],lo.inputs[0]);links.new(sep.outputs[axis],hi.inputs[0]);tests.extend([lo,hi])
  prev=tests[0].outputs[0]
  for test in tests[1:]:mul=n.new('ShaderNodeMath');mul.operation='MULTIPLY';links.new(prev,mul.inputs[0]);links.new(test.outputs[0],mul.inputs[1]);prev=mul.outputs[0]
  em=n.new('ShaderNodeEmission');links.new(prev,em.inputs['Strength']);links.new(em.outputs[0],n.new('ShaderNodeOutputMaterial').inputs['Surface']);screen.data.materials.clear();screen.data.materials.append(mat)
  for y in range(3):
   for x in range(4):
    tests[0].inputs[1].default_value=x/4;tests[1].inputs[1].default_value=(x+1)/4;tests[2].inputs[1].default_value=y/3;tests[3].inputs[1].default_value=(y+1)/3
    render(sc,out/f'basis-{y*4+x:02}.png',BW,BH,32)
  # Independent unit-white emitter for evaluating the low-sample basis approximation.
  if 'rasterSize' in profile['tube']:
   # Illuminate the full active raster in one independent pass.
   for i,limit in enumerate(tests):limit.inputs[1].default_value=i%2
  else:
   links.remove(em.inputs['Strength'].links[0]);em.inputs['Strength'].default_value=1
  render(sc,out/'transport-white.png',BW,BH,96)
 profile['bake']={'engine':'Blender '+bpy.app.version_string+' / Cycles CPU','roomSamples':args.samples,'basisSamples':32,'storage':'8-bit sRGB PNG, no output dithering; opaque RGB transport and coverage, RGBA room layer','diffuseBounces':3,'basisGrid':[4,3],'basisOrder':'x fastest; rows bottom to top','output':[W,H],'basisSize':[BW,BH],'frontOnly':True,'meshCoordinates':'+X right, +Y up, +Z towards viewer; metres in GLB','recipeStatus':'native' if not delta else 'aspect rebuild' ,'view':'fixed perspective, parallel to Z, off-axis shift from eyeY and aimY','linearCombination':'Decode Standard sRGB PNGs to linear; add weighted screen-region responses before one output encoding.','seconds':round(time.time()-started,2),'scriptSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
 profile['mesh']={'vertices':sum(len(o.data.vertices) for o in sc.objects if o.type=='MESH'),'polygons':sum(len(o.data.polygons) for o in sc.objects if o.type=='MESH')}
 if profile.get('wear'):profile['wear']['scriptSha256']=hashlib.sha256((LAB/'wear.py').read_bytes()).hexdigest()
 (out/('wear-bake.json' if args.worn else 'manifest.json')).write_text(json.dumps(profile,indent=2)+'\n');print('CABINET_COMPLETE',id,profile['bake'],flush=True)
if __name__=='__main__':
 for id in (sorted(p.stem for p in (LAB/'profiles').glob('*.json')) if args.model=='all' else [args.model]):run(id)
