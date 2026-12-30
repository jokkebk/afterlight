"""Offline Cycles accessories. Run with bpy 4.5.9 and Pillow, see README."""
import argparse
import json
from math import sin, cos, pi
from pathlib import Path
from random import Random

import bpy
import numpy as np
from mathutils import Vector, Matrix
from PIL import Image
from build import LAB, ROOT, MM, material, mesh, setup, color, label, sweep

# Width at the front plane, offset from the optical axis, eye above the table.
# Millimetres, the same coordinate system as build.py, +Y up, +Z to viewer.
specs = {
    'dec-vt100': (133, 345, 486),
    'adm-3a': (119, -293, 144),
    'commodore-1702': (111, 263, 176),
    'mac-128k': (108, 217, 382),
    'ibm-5153': (152, 298, 173),
    'aster-73': (186, 316, 164),
    'terminal-74': (125, 282, 164),
}
output = ROOT / 'apps/terminal/media'
tmp = ROOT / '.build/media'
tmp.mkdir(exist_ok=True, parents=True)
output.mkdir(exist_ok=True, parents=True)


def finish(o, radius):
    if radius:
        bevel = o.modifiers.new('Fillet', 'BEVEL')
        bevel.width = radius*MM
        bevel.segments = 5
        bevel.harden_normals = True
        o.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return o


def slab(name, x, y, z, w, h, depth, mat, radius=.18):
    verts = [(x+i*w/2, y+j*h/2, z+k*depth/2)
             for k in (-1, 1) for i, j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    faces = [(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    return finish(mesh(name, verts, faces, mat, False), radius)


def turned(name, a, b, r, mat, edge=.08, tip=None, sides=48):
    d = (Vector(b)-Vector(a)).normalized()
    u = d.orthogonal().normalized()
    v = d.cross(u)
    ring = [u*cos(i*2*pi/sides)+v*sin(i*2*pi/sides) for i in range(sides)]
    verts = [Vector(q)+f*point for q,f in [(a,r),(b,tip or r)] for point in ring]
    faces = [tuple(reversed(range(sides))),tuple(range(sides,2*sides))]
    faces += [(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]
    return finish(mesh(name, verts, faces, mat, False), edge)


def disc(x,y,z,r,h,mat,edge=.08,sides=48):
    return turned('Turned part',(x,y,z),(x,y,z+h),r,mat,edge,sides=sides)


def lamp(x,y,z):
    # Recessed cup, dark gasket, transparent collector with a diffusing die.
    disc(x,y,z,2.4,.33,black)
    disc(x,y,z+.3,1.9,.26,steel)
    disc(x,y,z+.52,1.72,.38,rubber)
    disc(x,y,z+.8,1.48,.8,lens,.38)
    disc(x,y,z+1.6,.96,.28,die,.13)
    if active:
        light = bpy.data.lights.new('Spill','POINT')
        light.energy = .00027
        light.color = (1,.31,.06)
        light.shadow_soft_size = .001
        obj = bpy.data.objects.new('Spill',light)
        bpy.context.collection.objects.link(obj)
        obj.location = (x*MM,y*MM,(z+2.55)*MM)


def stock():
    global black, rubber, steel, ivory, paper, ink, amber, lens, die
    black = material('Graphite','29282b',.42,True)
    rubber = material('Nitrile','121212',.84)
    steel = material('Nickel','b1afa9',.22,False,.91)
    ivory = material('Transfer','f5efdd',.52)
    paper = material('Uncoated label','eee6d4',.83,True)
    ink = material('Printing','3a3936',.79)
    amber = material('Orange enamel','dc5827',.38)
    lens = material('Pilot lens','572609',.14)
    die = material('Pilot lamp','481f09',.22)
    if active:
        for m,power in [(lens,1.45),(die,7)]:
            shader = m.node_tree.nodes.get('Principled BSDF')
            shader.inputs['Emission Color'].default_value = color('ff9d30')
            shader.inputs['Emission Strength'].default_value = power


def feet(width, depth):
    for x in (-width*.39,width*.39):
        for z in (-depth+9,-9):
            slab('Rubber foot',x,1.9,z,13,3.8,11,rubber,1.3)


def ticket(x,y,z,w,h,mat=None):
    slab('Label pocket',x,y,z,w+2.6,h+2.6,1.6,mat or rubber,.76)
    slab('Slip of card',x,y,z+.88,w,h,.26,paper,.1)
    target(x,y,z+1,w-4)


def selector(n,dec):
    w = 133 if dec else 119
    p = 19.5 if dec else 21
    H = n*p + (27 if dec else 25)
    shell = material('DEC ivory','d7cfba',.56,True) if dec else material('LSI ice','c6d6d7',.51,True)
    brown = material('Shroud','29252a',.37,True)
    key = material('Polished caps','333036',.26)
    chrome = material('Lever','e8e4de',.17,False,.94)
    satin = material('Brushed aluminium','aaa9a1',.39,True,.52)
    feet(w,65)
    if dec:
        slab('Lower pan',0,8,-33,w-4,9,64,brown,3)
        slab('Rolled top',0,(H+10)/2,-35,w,H-10,69,shell,6)
    else:
        # Match the ADM pad's two nested shells. Its narrow return faces
        # down towards the desk, shaded by the overhanging ice-coloured rim.
        blue = material('ADM lower shell','2b4d65',.57,True)
        for name,mat,sections in [
            ('Tapered return',blue,[(109,60,5,3.4),(113,64,5.6,4),(118,69,6,8.2),(116,67,6,8.6)]),
            ('Keypad skirt',shell,[(118,69,6,8.5),(119,70,6,9.3),(119,70,6,13.2),
                                   (118,69,6,14),(115,66,6,14.4)])]:
            pan = sweep(name,[(a,b,r,y,0,35) for a,b,r,y in sections],mat)
            pan.rotation_euler.x = -pi/2
        slab('Rolled top',0,(H+10)/2,-35,w,H-10,69,shell,7)
    # Continuous radius from outer moulding down into a separate control well.
    cy = (H+10)/2
    panel = n*p+2
    sweep('Rolled opening', [
        (w-2,H-12,7,-6,0,cy),(w-2,H-12,7,-4,0,cy),
        (w-4,H-14,6,-1,0,cy),(w-9,H-18,5,0,0,cy),
        (w-14,panel+2,4,0,0,cy-1),(w-16,panel,3,-2,0,cy-1)
    ], shell)
    slab('Panel',0,cy-1,-1,w-13,panel+1,2.1,brown if dec else satin,1)
    if dec:
        # Rounded graphite lip, recessed keys in one continuous opening.
        slab('Switch channel',-47,cy-1,.4,19,n*p,.96,rubber,.47)
        for i in range(4):
            slab('Silkscreen',-55+i*3.4,H-4.9,.1,3.05,3.2,.12,ink,.05)
            label('line'[i],-55+i*3.4,H-5.77,.18,2.65,shell,'CENTER')
        label('VT  /  SELECT',-41,H-5.8,.12,2.55,ink)
        for x in range(24,56,3):
            slab('Vent',x,H+.01,-28,1.45,.12,26,brown,.05)
    else:
        label('L E A R   S I E G L E R',0,10.1,.1,2.9,blue,'CENTER')
    for i in range(n):
        y = cy-1+((n-1)/2-i)*p
        if dec:
            z = 2 if active else 5.3
            # Narrow skirt growing out to a rolled top, just like the keyboard.
            sweep('Key skirt', [(17.7,18,1,.75,-47,y),(16.4,16,1.9,z+1,-47,y),
                                 (15,14.4,2,z+2,-47,y)],key)
            slab('Cap',-47,y,z+1.45,15,14.5,1.75,key,.8)
            label('%02d'%(i+1),-47,y-1.9,z+2.35,5.6,ivory,'CENTER')
            lamp(-31,y,.1)
            ticket(16,y,.3,79,15.6)
        else:
            x = -39
            disc(x,y,.1,7.2,.44,rubber)
            disc(x,y,.55,6.65,.42,steel)
            disc(x,y,.98,5.95,2.65,chrome,.27,6)
            disc(x,y,3.6,4.52,1.27,steel,.23)
            disc(x,y,4.84,3.45,.55,rubber)
            d = 1 if active else -1
            turned('Toggle shaft',(x,y,5),(x,y+d*4.4,14),1.85,chrome,.2,1.38)
            turned('Bakelite grip',(x,y+d*3.3,12),(x,y+d*7,19),2.32,key,.75,2.68)
            lamp(-25,y,.15)
            ticket(15,y,.25,68,13,steel)
    return H+18


def tapes(n):
    clear = material('Polystyrene','c4c6c6',.13)
    # Thin-wall, optical highlight over a clear sheet. Leave spines legible.
    nodes,links = clear.node_tree.nodes,clear.node_tree.links
    blend = nodes.new('ShaderNodeMixShader')
    blend.inputs[0].default_value = .065
    links.new(nodes.new('ShaderNodeBsdfTransparent').outputs[0],blend.inputs[1])
    links.new(nodes.get('Principled BSDF').outputs[0],blend.inputs[2])
    links.new(blend.outputs[0],nodes.get('Material Output').inputs[0])
    edge = material('Polished edge','969696',.14,False,.65)
    shell = material('Smoke','242325',.26)
    stripe = [material('Inlay',s,.68) for s in ['cf4625','d88117','cb9f33','2f927e','417597','893d4c']]
    for i in range(n):
        base=(n-i-1)*17
        x = [0,-1.7,.6,-.6,1.8,.4][i]
        z = [-2,.3,-.6,-4.9,-1.4,-3][i]
        # Each cassette sits in a separate hinged library case.
        slab('Lower half',x,base+2,z-35,109,4,70,shell,.74)
        slab('Hinge',x,base+9.3,z-68,108,14.4,3.8,black,.6)
        for side in (-1,1):
            u = x+side*53.6
            slab('Case wall',u,base+9.9,z-35,1.8,12.7,69,edge,.57)
            slab('Return',u,base+10,z-38,1.9,8,57,shell,.38)
            slab('Outer shell',u+side*.22,base+10,z-35,1.9,13,70,clear,.45)
            slab('Hinge pin',x+side*51,base+9,z-1.6,3.7,13,2.1,shell,.55)
        slab('Folded inlay',x,base+8.8,z-1.25,99,13.7,.6,paper,.25)
        for a in (-1,1):
            slab('Corner glint',x+a*53.7,base+8.8,z-.08,.7,14,.62,edge,.29)
            disc(x+a*51,base+9,z-.65,.94,.33,edge,.13)
        slab('Spine',x,base+8.8,z-.5,108.7,15.2,.9,clear,.41)
        for a,b in [(1.15,.88),(15.9,.81)]:
            slab('Lip',x,base+a,z-.6,107.8,b,.98,edge,.22)
        for j in range(3):
            slab('Band',x-48+j*1.6,base+8.8,z-.9,1.6,13.5,.1,stripe[(i+j)%6],.02)
        slab('Index',x+40,base+8.8,z-.89,16,13.5,.1,stripe[i],.02)
        label(['C60','C90','C46'][i%3],x+40,base+7.05,z-.8,4.8,ivory,'CENTER')
        slab('Rule',x-6,base+3.45,z-.9,72,.19,.09,ink,.02)
        target(x-6,base+9,z-.85,72.5)
        # Clear top, label, ribbon window and six-lug spools.
        slab('Cassette',x,base+9.9,z-35,100,11.4,63,black,1.85)
        slab('Label',x,base+15.63,z-39,92,.12,43,paper,.04)
        slab('Printed line',x,base+15.73,z-54,92,.12,6,stripe[i],.04)
        slab('Window',x,base+15.8,z-37,62,.13,15,rubber,.05)
        for side in (-1,1):
            u = x+side*21.3
            def spool(a,b,r,mat):
                turned('Reel',(u,base+a,z-37),(u,base+b,z-37),r,mat,.035)
            spool(15.8,15.91,8.5,shell)
            spool(15.91,16.02,6.6,ivory)
            spool(16.02,16.1,4.8,rubber)
            for k in range(6):
                a=k*pi/3
                slab('Lug',u+4.4*cos(a),base+16.15,z-37+4.4*sin(a),1.6,.1,1.6,ivory,.03)
        slab('Clear lid',x,base+16.65,z-35,109,.7,70,clear,.34)
    return 17*n+13


def cartridges(n):
    pitch = 19
    height = 22+pitch*n
    case = material('Textured housing','4f534e',.5,True)
    cartridge = material('Resin','292b29',.36,True)
    olive = material('Sage trim','91988b',.52,True)
    enamel = [material('Eject',s,.34) for s in ['d85a20','758b88','bba274','626d6c','a34b23','ccb692']]
    feet(125,86)
    slab('Rack',0,(height+3)/2,-47,125,height-3,81,case,4.2)
    slab('Top rail',0,height-5,-10,124,9,19,olive,2)
    slab('Bottom rail',0,8,-10,124,9,19,olive,2)
    for x in (-60,60):
        slab('Upright',x,(height+3)/2,-9,4.5,height-11,14,case,1.3)
    for x in range(-48,49,4):
        slab('Air channel',x,height-4.9,-.38,2,4.5,.43,rubber,.21)
    slab('Plate',-36,8,-.4,41,5.5,.65,black,.18)
    slab('Flag',-53.6,8,0,3.5,3.5,.2,amber,.09)
    label('PROGRAM   /   74',-49.5,6.95,0,3.25,ivory)
    for i in range(n):
        y = height-9-(i+.5)*pitch
        slab('Slot',0,y,-5.7,116,19,3,rubber,.6)
        slab('Cartridge',0,y,-.55,113,17.4,9,cartridge,1.5)
        for j in range(4):
            slab('Grip',-54+j*2.35,y,4.16,1.36,12,1,black,.48)
        slab('Upper lip',-2,y+6.6,4.05,84,.75,.9,black,.31)
        slab('Lower lip',-2,y-6.6,4.05,84,.75,.9,black,.31)
        slab('Card',-2,y,4,83,12,.28,paper,.12)
        slab('Keyway',48,y,4,12,13,.4,rubber,.15)
        slab('Key',48,y,5.1,9.7,11,3.1,enamel[i],1.18)
        for j in (-2,0,2):
            slab('Rib',48,y+j,6.7,7,.63,.54,enamel[i],.26)
        target(-2,y,4.15,79)
    return height+12


def floppy(x,y,z,index,band):
    # Shutter at the bottom, buried in the slot. The label wraps over the top.
    shell = material('Disk jacket',['47454a','5b5c5a','43434a','585452'][index%4],.48,True)
    slab('Disk',x,y+47,z,90,94,3.3,shell,.84)
    slab('Sliding shutter',x-3,y+14,z+1.66,47,26,.24,steel,.1)
    slab('Label',x,y+71.5,z+1.69,72,44,.16,paper,.07)
    slab('Fold',x,y+93.87,z,71.8,.28,2.1,paper,.12)
    for side in (-1,1):
        u = x+side*40.4
        slab('Pin',u,y+79,z+1.68,1.8,1.2,.1,rubber,.04)
        slab('Write protect',u,y+87,z+1.67,5.4,6,.22,rubber,.1)
        slab('Slider',u,y+88,z+1.81,4.7,3.6,.18,black,.07)
    slab('Colour tab',x-33.8,y+71.5,z+1.8,4,43.7,.1,band,.03)
    for j in range(4):
        slab('Ruling',x+2,y+78-j*6,z+1.8,65,.27,.09,ink,.02)
    label('400K',x+31,y+51.5,z+1.8,2.95,ink,'RIGHT')
    label('SS  /  DD',x-29,y+51.5,z+1.8,2.8,ink)
    target(x+2,y+85.8,z+1.8,62)


def sleeve(x,y,z,index,blue):
    slab('5.25 disk',x,y+66.7,z,133.4,133.4,1.5,black,.7)
    slab('Fold',x,y+131.7,z+.78,131,.32,.13,rubber,.04)
    slab('Envelope back',x,y+64,z-1,136,128,.34,paper,.16)
    slab('Envelope front',x,y+64,z+1.05,136,128,.34,paper,.16)
    for side in (-1,1):
        slab('Return fold',x+side*67.7,y+64,z,.68,128,2.15,paper,.28)
    for i in range(3):
        slab('Pinstripe',x-63+2.25*i,y+65,z+1.27,1.6,126,.08,blue,.03)
    for i in range(4):
        slab('Write-on lines',x+3,y+111-7*i,z+1.28,114,.34,.08,blue,.03)
    label('DISKETTE',x-54,y+82,z+1.29,4.3,blue)
    label('5 1/4     DOUBLE DENSITY',x+59,y+82,z+1.29,3.45,blue,'RIGHT')
    for i in range(6):
        slab('Stripes',x+41-i*2.7,y+62+i*2.3,z+1.26,52,1.44,.08,blue,.02)
    target(x+3,y+118.4,z+1.3,112)


def card(x,y,z,index,buff):
    # A thin sheet with real rectangular apertures, clipped corner and printed
    # row numbers. Make faces around the holes instead of hundreds of booleans.
    verts,faces = [],[]
    def quad(a,b,c,d):
        k=len(verts)
        faces.append((k,k+1,k+2,k+3))
        verts.extend((x+u,y+v,z) for u,v in (a,b,c,d))
    def strip(l,r,b,t):
        quad((l,b),(r,b),(r,t),(l,t))
    strip(-93,93,0,20)
    strip(-93,-88,20,60)
    strip(88,93,20,60)
    # 80-column stock, .055 by .125 inch punches on .250 inch rows.
    # Reserve the upper field for a handwritten legend on this index card.
    hole_w, hole_h = .055*25.4, .125*25.4
    gap = (2.2-hole_w)/2
    # Uneven fields separated by unused columns. Repeatable for a given card
    # across occupancy levels, independent of any actual terminal data.
    punches = Random(1973+index)
    for col in range(80):
        a = -88+col*2.2
        high = 21+punches.randrange(6)*6.35
        if col in (6,7,17,26,27,28,40,41,52,58,59,68,69,70,71):
            strip(a,a+2.2,20,60)
        else:
            strip(a,a+2.2,20,high)
            strip(a,a+gap,high,high+hole_h)
            strip(a+2.2-gap,a+2.2,high,high+hole_h)
            strip(a,a+2.2,high+hole_h,60)
    strip(-93,93,60,74)
    quad((-93,74),(93,74),(93,82),(-85,82))
    mesh('Punched card',verts,faces,buff,False)
    slab('Registration rule',x,y+61,z+.08,184,.42,.09,ink,.02)
    for j in range(6):
        label(str(9-j),x-91,y+21.55+j*6.35,z+.06,2.65,ink)
    for j in range(8):
        label('1  2  3  4  5  6  7  8  9  0',x-88+j*22,y+58,z+.06,1.53,ink)
    slab('Sort mark',x+85,y+71,z+.09,6,20,.14,amber,.05)
    target(x-1,y+71.1,z+.13,155)


def filebox(n,model):
    mac = model=='mac-128k'
    ibm = model=='ibm-5153'
    # The long edge of a card extends past the open ends of its stand.
    w,step,pitch,lip = (104,13,13,44) if mac else (150,20.5,16,76) if ibm else (168,23,19,25)
    depth = max((n+1)*pitch+10,68)
    moulding = (material('Macintosh ABS','cfc2ac',.61,True) if mac else
                material('Putty','bcb8aa',.57,True) if ibm else
                material('Bronze','9d8253',.42,True,.65))
    tray = material('Tray','534d45' if mac else '42423f',.55,True)
    walnut = material('Walnut','69412a',.48,True)
    blue = material('Ultramarine','214c80',.62)
    colours = [material('Index',s) for s in ['ab4638','426382','477865','d0923c','816891','8e6546']]
    feet(w,depth)
    slab('Base',0,6,-depth/2,w,6,depth,tray,2.3)
    slab('Front lip',0,(lip+8)/2,-3,w if mac or ibm else 143,lip-6,6,moulding,2.3)
    slab('Line',0,10,-.04,w-8 if mac or ibm else 135,.4,.16,tray,.07)
    for j in range(n):
        z = -14-j*pitch
        y = 11+j*step
        i = n-j-1
        # Both shelves and grooves step up and away from the viewer.
        slab('Stair',0,(y+8)/2,z,w-8,y-8,pitch,tray,.7)
        for side in (-1,1):
            slab('Groove wall',0,y+(lip-14)/2,z+side*(pitch*.32),w-9 if mac or ibm else 138,lip-14,pitch*.23,tray,1)
            if mac or ibm:
                slab('Side cheek',side*(w-5)/2,(y+lip-3)/2,z-1,5,y+lip-17,pitch+1,moulding,1.4)
        if mac:
            floppy([0,-1.6,.7,-.8][i%4],y,z,i,colours[i])
        elif ibm:
            sleeve([0,1.4,-1.6,1][i%4],y,z,i,blue)
        else:
            # Small independent rakes and lateral offsets in the metal channels.
            start = len(bpy.context.collection.objects)
            card([-.4,2,-3,1.6,.8,-2][i],y,z,i,material('Buff stock',['e4c78c','d7b986','edd098'][i%3],.8,True))
            angle = [.027,.083,.05,.101,.012,.07][i]
            pivot = Vector((0,y*MM,z*MM))
            rake = Matrix.Translation(pivot) @ Matrix.Rotation(-angle,4,'X') @ Matrix.Translation(-pivot)
            for o in list(bpy.context.collection.objects)[start:]:
                o.matrix_world = rake @ o.matrix_basis
            tags.pop()
            target([-.4,2,-3,1.6,.8,-2][i]-1,y+71.1*cos(angle),z-71.1*sin(angle),155)
    if mac:
        # Thumb recess, latch and index stripes on the front moulding.
        slab('Recess',0,30,0,26,10,1.1,tray,.52)
        slab('Latch',0,30,1,20,8,2.6,moulding,1.28)
        for j in range(3):
            slab('Knurl',0,28.7+j*1.35,2.34,14,.6,.54,tray,.23)
        for j,c in enumerate([2,3,0,4,1]):
            slab('Index',-42+j*1.9,17,0,1.9,5,.3,colours[c],.1)
    elif ibm:
        slab('Tag surround',0,42,.35,76,23,2,steel,.97)
        slab('Black trim',0,42,1.4,72,19,1,black,.43)
        slab('Index card',0,42,2,68,16,.47,paper,.2)
        label('D I S K E T T E S',0,40,2.26,6,ink,'CENTER')
        for k in range(3):
            slab('Front grooves',0,17+k*2,-.01,134,.8,.5,tray,.23)
    else:
        for j in range(n):
            for x in (-78,78):
                slab('Walnut end',x,15+step*j/2,-7-j*pitch,14,20+step*j,9,walnut,1.6)
        label('A S T E R     /     D A T A',0,14,.25,5.5,black,'CENTER')
    tags.reverse()
    return (112 if mac else 151 if ibm else 103)+(n-1)*step+12


def target(x,y,z,width):
    k = D/(D-z)
    # Project the *paper*, not its surrounding case. Units are front widths.
    project = [(X+x)*k-X, eye+(y-eye)*k]
    tags.append([round((project[0]+W/2)/W,5),round(project[1]/W,5),round(width*k/W,5)])


def scene(model,n,on):
    global active, W, X, eye, D, tags
    active, tags = on, []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    profile = json.loads((LAB/'profiles'/f'{model}.json').read_text())
    W,X,eye = specs[model]
    D = profile['camera']['distance']
    stock()
    if model in ('dec-vt100','adm-3a'):
        height = selector(n,model=='dec-vt100')
    elif model == 'commodore-1702':
        height = tapes(n)
    elif model == 'terminal-74':
        height = cartridges(n)
    else:
        height = filebox(n,model)
    floor = slab('Desk',0,-2,-50,600,4,500,material('Walnut desk','46372c',.68))
    floor.is_shadow_catcher = True
    sc,lights = setup(profile)
    # Move the camera relative to the prop instead of shifting all vertices.
    # A cropped sensor keeps the monitor's original off-axis projection.
    cam = sc.camera
    cam.location = (-X*MM,eye*MM,D*MM)
    span = 1.4*W
    margin = W*.12
    pixels = round(args.width*1.4)
    lines = round((height+margin)*pixels/span)
    cam.data.lens = D*36/span
    cam.data.shift_x = X/span
    cam.data.shift_y = (.5*lines/pixels-(margin+eye)/span)
    sc.render.resolution_x = pixels
    sc.render.resolution_y = lines
    sc.render.resolution_percentage = 100
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 6
    sc.cycles.samples = args.samples
    sc.cycles.use_adaptive_sampling = False
    sc.cycles.seed = 1984
    sc.view_settings.exposure = -.36
    sc.render.filepath = str(tmp/(model+('-active.png' if active else '-room.png')))
    bpy.ops.render.render(write_still=True)
    image = Image.open(sc.render.filepath).convert('RGBA')
    # The finite shadow catcher extends past the desk into the wall at high
    # camera angles. Feather only its translucent contribution near the crop.
    alpha = np.asarray(image.getchannel('A'),dtype=float)/255
    y,x = np.ogrid[:lines,:pixels]
    across = np.minimum(x,pixels-1-x) / (.15*args.width)
    above = ((lines-y)/args.width-.12)
    coverage = np.clip(np.minimum(across, np.minimum((.24-above)/.16,(above+.12)/.08)),0,1)
    coverage = np.maximum(coverage, np.clip((alpha-.60)/.34,0,1))
    image.putalpha(Image.fromarray(np.rint(255*alpha*coverage).astype('uint8')))
    return image,tags


def bake(model,n):
    frame,rows = scene(model,n,False)
    width,height = frame.size
    if model in ('dec-vt100','adm-3a'):
        pressed,_ = scene(model,n,True)
        cut = round(.54*args.width)
        atlas = Image.new('RGBA',(width+cut,height))
        atlas.paste(frame)
        atlas.paste(pressed.crop((0,0,cut,height)),(width,0))
        frame = atlas
    name = f'{model}-{n}'
    frame.save(args.dest/(name+'.webp'),quality=94,method=5)
    meta = dict(height=round(height/args.width,5), atlas=round(frame.width/args.width,5), rows=rows)
    if args.dest == output:
        (tmp/(name+'.json')).write_text(json.dumps(meta))
    print('BAKED',name,meta,flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--models',nargs='+',default=list(specs))
    parser.add_argument('--counts',nargs='+',type=int,default=range(1,7))
    parser.add_argument('--samples',type=int,default=20)
    parser.add_argument('--width',type=int,default=576)
    parser.add_argument('--dest',type=Path,default=output)
    parser.add_argument('--pack-only',action='store_true')
    args = parser.parse_args()
    args.dest.mkdir(parents=True,exist_ok=True)
    if not args.pack_only:
        for model in args.models:
            for count in args.counts:
                bake(model,count)
    if args.dest == output and (args.pack_only or (set(args.models)==set(specs) and set(args.counts)==set(range(1,7)))):
        # A small stationary stipple shared by all plates. Keep it separate
        # from WebP colour compression and scale it with the display density.
        grain = np.random.default_rng(1974).integers(0,256,(128,128),dtype=np.uint8)
        Image.fromarray(grain).save(output/'grain.webp',lossless=True)
        data = {m:[json.loads((tmp/f'{m}-{i}.json').read_text()) for i in range(1,7)] for m in specs}
        (output/'projection.mjs').write_text('// Generated by accessories.py. Coordinates in front widths.\nexport default '+json.dumps(data).replace('}, {', '},\n{')+';\n')
