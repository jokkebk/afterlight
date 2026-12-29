import assert from 'node:assert/strict';
import {signalImage,lowpass,checkSignal} from './model.mjs';
let count=0;function test(name,f){f();count++;console.log('PASS',name);}
function fixture(w,h,fn){const b=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++)b.set([...fn(x,y),255],(y*w+x)*4);return b;}
const w=96,h=8,gray=fixture(w,h,()=>[128,128,128]);
test('RGB bypass is byte-exact and returns independent storage',()=>{const r=signalImage(gray,w,h);assert.deepEqual(r,gray);assert.notEqual(r,gray);});
test('FIR is normalized and symmetric',()=>{const k=lowpass(.04);assert.ok(Math.abs(k.reduce((s,x)=>s+x,0)-1)<1e-12);assert.deepEqual(k,k.slice().reverse());});
test('Black stays black through the carrier path',()=>{const r=signalImage(fixture(w,h,()=>[0,0,0]),w,h,{path:'pal'});assert.ok(r.every((v,i)=>v===(i%4===3?255:0)));});
test('Neutral DC survives modulation and decoding',()=>{const r=signalImage(gray,w,h,{path:'pal'});assert.ok(Math.max(...r.map((v,i)=>Math.abs(v-gray[i])))<=1);});
test('Separated color bars retain interior color on both PAL line parities',()=>{const src=fixture(w,h,x=>x<48?[180,70,80]:[40,180,140]),r=signalImage(src,w,h,{path:'yc',delay:0});for(let y=0;y<h;y++)for(const x of [20,72])for(let c=0;c<3;c++)assert.ok(Math.abs(r[(y*w+x)*4+c]-src[(y*w+x)*4+c])<=1);});
test('Narrow chroma bandwidth spreads an equal-luma color transition',()=>{const src=fixture(w,h,x=>x<48?[180,60,60]:[60,98,180]),a=signalImage(src,w,h,{path:'yc',bandwidth:.6,delay:0}),b=signalImage(src,w,h,{path:'yc',bandwidth:1.8,delay:0});assert.ok(a[45*4+2]>b[45*4+2]);});
test('Composite produces false color on monochrome detail; Y/C does not',()=>{const src=fixture(w,h,x=>{const v=x%2?230:25;return [v,v,v];}),a=signalImage(src,w,h,{path:'pal',delay:0,crosstalk:1}),b=signalImage(src,w,h,{path:'yc',delay:0});const chroma=r=>{let s=0;for(let i=0;i<r.length;i+=4)s+=Math.abs(r[i]-r[i+2]);return s;};assert.ok(chroma(a)>chroma(b)+500);});
test('Phase is deterministic and changes composite artifacts',()=>{const src=fixture(w,h,x=>{const v=x%2?230:25;return [v,v,v];}),a=signalImage(src,w,h,{path:'pal',delay:0}),b=signalImage(src,w,h,{path:'pal',phase:.25,delay:0});assert.deepEqual(a,signalImage(src,w,h,{path:'pal',delay:0}));assert.notDeepEqual(a,b);});
test('Line averaging reduces alternating-row chroma',()=>{const src=fixture(w,h,(x,y)=>y%2?[190,60,70]:[40,120,190]),a=signalImage(src,w,h,{path:'yc',delay:0}),b=signalImage(src,w,h,{path:'yc',delay:1});const d=r=>Math.abs(r[(w*3+40)*4]-r[(w*4+40)*4]);assert.ok(d(b)<d(a)/2);});
test('Malformed controls are rejected',()=>{assert.throws(()=>checkSignal({phase:NaN}));assert.throws(()=>checkSignal({path:'ntsc'}));assert.throws(()=>checkSignal({bandwidth:0}));});
console.log(count+' signal groups passed.');
