import assert from 'node:assert/strict';
import fs from 'node:fs';
import {project,screenUV,checkManifest,composeLight} from '../../lib/crt/cabinets/model.mjs';
let n=0;function test(name,fn){fn();n++;console.log('PASS',name);}
for(const id of ['adm-3a','dec-vt100','mac-128k','commodore-1702','ibm-5153','aster-73','terminal-74']){
 const p=JSON.parse(fs.readFileSync(new URL('../../lib/crt/cabinets/assets/'+id+'/manifest.json',import.meta.url)));
 test(id+' camera-to-tube round trips native surface points',()=>{checkManifest(p);for(const u of [.05,.2,.5,.8,.95])for(const v of [.05,.3,.7,.95]){const t=p.tube,[w,h]=t.rasterSize??t.size,x=(u-.5)*w,y=(.5-v)*h,z=t.center[2]+Math.sqrt(t.radius*t.radius-x*x-y*y)-t.radius,xy=project([t.center[0]+x,t.center[1]+y,z],p.camera),back=screenUV(...xy,p);assert.ok(Math.abs(back[0]-u)<1e-12);assert.ok(Math.abs(back[1]-v)<1e-12);}});
 if(id==='mac-128k')test('Mac raster is smaller than the glass on all sides',()=>{
   const t=p.tube;
   assert.deepEqual(t.rasterSize,[177.8,119.4]);
   for(const axis of [0,1])for(const sign of [-1,1]){
     const point=t.center.slice(),offset=sign*(t.rasterSize[axis]+t.size[axis])/4;
     point[axis]+=offset;
     point[2]+=Math.sqrt(t.radius**2-offset**2)-t.radius;
     const uv=screenUV(...project(point,p.camera),p);
     assert.ok(Math.abs(uv[axis]-.5)>.5);
   }
   for(const rasterSize of [[196,119],[0,105],[178,147],[NaN,119],[150]]){
     assert.throws(()=>checkManifest({...p,tube:{...t,rasterSize}}),/fit the glass/);
   }
 });
 test(id+' full front and control anchors fit inside the bake',()=>{for(const x of [-p.frontSize[0]/2,p.frontSize[0]/2])for(const y of [-p.frontSize[1]/2,p.frontSize[1]/2]){const uv=project([x,y,5],p.camera);assert.ok(uv.every(v=>v>.015&&v<.985));}for(const c of p.controls)assert.ok(project(c.center,p.camera).every(v=>v>0&&v<1));});
 test(id+' final mesh is a valid nonempty GLB with native metadata',()=>{const b=fs.readFileSync(new URL('../../lib/crt/cabinets/assets/'+id+'/front.glb',import.meta.url));assert.equal(b.toString('utf8',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);const json=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));if(id==='adm-3a'){
   const names=json.meshes.map(m=>m.name);
   for(const name of ['Clamshell rolled perimeter','Tube reveal adm-3a','Tube surface'])assert.ok(names.includes(name));
   assert.ok(!names.some(n=>/knob|dial/i.test(n)),'contrast knob belongs to the live deck');
 }else if(id==='dec-vt100'){
   const bounds=name=>{
     const node=json.nodes.find(n=>n.name===name);
     return json.accessors[json.meshes[node.mesh].primitives[0].attributes.POSITION];
   };
   assert.ok(bounds('Wraparound charcoal brow').count>50000,'dense bend through the upper reflection');
   const foot=bounds('Set-back base');
   assert.ok((foot.max[1]-foot.min[1])*1000/p.camera.viewHeight<.1,'short plinth in Monitor view');
 }else assert.ok(json.meshes.length>5);assert.ok(p.mesh.vertices>5000);assert.equal(p.stretch.policy,'rebuild-and-rebake');});
}
test('screen transport remains linear and channel independent',()=>{const r=Array.from({length:12},()=>[.1,.2,.3]),colors=Array.from({length:12},()=>[1,0,0]),a=composeLight([0,0,0],[0,0,0],r,colors),b=composeLight([0,0,0],[0,0,0],r,colors,{bounce:2});assert.equal(a[1],0);assert.equal(a[2],0);assert.equal(b[0],a[0]*2);});
test('power removes screen emission and housing response but retains room light',()=>{assert.deepEqual(composeLight([.1,.2,.3],[1,1,1],[[1,1,1]],[[1,1,1]],{power:false,mask:1}),[.1,.2,.3]);assert.deepEqual(composeLight([1,1,1],[0,0,0],[[1,1,1]],[[0,0,0]],{room:0}),[0,0,0]);});
test('screen reflection is independent of the cabinet room response',()=>{assert.deepEqual(composeLight([.1,.2,.3],[0,0,0],[],[],{glass:0,mask:0}),[.1,.2,.3]);assert.deepEqual(composeLight([.1,.2,.3],[0,0,0],[],[],{glass:0,mask:1}),[0,0,0]);});
// Inspect the delivered geometry, not just the camera formulas: a planar lip
// previously intersected the sphere and produced a folded-looking corner.
const ibmBytes=fs.readFileSync(new URL('../../lib/crt/cabinets/assets/ibm-5153/front.glb',import.meta.url)),jsonLength=ibmBytes.readUInt32LE(12),ibmGLB=JSON.parse(ibmBytes.toString('utf8',20,20+jsonLength)),binStart=28+jsonLength;
function positions(name){const mesh=ibmGLB.meshes.find(m=>m.name===name);assert.ok(mesh,'Missing '+name);const a=ibmGLB.accessors[mesh.primitives[0].attributes.POSITION],v=ibmGLB.bufferViews[a.bufferView];assert.equal(a.componentType,5126);return Array.from({length:a.count},(_,i)=>Array.from({length:3},(_,c)=>ibmBytes.readFloatLE(binStart+(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??12)+c*4)*1000));}
test('IBM recess stays in front of the glass through corners and edge midpoints',()=>{const t=JSON.parse(fs.readFileSync(new URL('../../lib/crt/cabinets/assets/ibm-5153/manifest.json',import.meta.url))).tube;const gaps=positions('Sphere-fitted screen recess').map(([x,y,z])=>z-(t.center[2]+Math.sqrt(t.radius**2-(x-t.center[0])**2-(y-t.center[1])**2)-t.radius));assert.ok(Math.min(...gaps)>.79);assert.ok(Math.min(...gaps)<.81);});
test('IBM control area is coplanar with the face and beside the opening',()=>{const face=positions('Flush face and control panel');assert.ok(face.every(p=>Math.abs(p[2]+.5)<1e-5));assert.ok(!ibmGLB.nodes.some(n=>n.name==='Right control strip'));const m=JSON.parse(fs.readFileSync(new URL('../../lib/crt/cabinets/assets/ibm-5153/manifest.json',import.meta.url)));for(const c of m.controls){assert.ok(c.center[0]-c.radius>125);assert.ok(c.center[0]+c.radius<163);assert.equal(c.center[2],9);}});
const aster=JSON.parse(fs.readFileSync(new URL('../../lib/crt/cabinets/assets/aster-73/manifest.json',import.meta.url)));
test('Aster controls are recessed inside the rim and below the tube',()=>{const panel=aster.mounts[0];assert.equal(panel.size[1],32);assert.ok(panel.center[2]<2);assert.ok(panel.center[1]-panel.size[1]/2>-135);assert.ok(panel.size[0]<360);for(const c of aster.controls){assert.ok(c.center[1]+12<aster.tube.center[1]-aster.tube.size[1]/2);assert.ok(c.center[0]-c.radius> -180);assert.equal(c.radius,8);}});
console.log(`${n} cabinet groups passed.`);
