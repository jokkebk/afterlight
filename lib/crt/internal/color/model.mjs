// Color pipeline v0.1. Palette/drive values and linear emitted light are distinct.
import {reference} from '../spatial-model.mjs';
export const clamp=x=>Math.max(0,Math.min(1,x));
export const decode=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
export const encode=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
const hex=s=>s.split(' ').map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255));
// Colodore default palette, Pepto's published VIC-II model (see README provenance).
export const C64=hex('000000 ffffff 813338 75cec8 8e3c97 56ac4d 2e2c9b edf171 8e5029 553800 c46c71 4a4a4a 7b7b7b a9ff9f 706deb b2b2b2');
export const RGBI=hex('000000 0000aa 00aa00 00aaaa aa0000 aa00aa aa5500 aaaaaa 555555 5555ff 55ff55 55ffff ff5555 ff55ff ffff55 ffffff');
export const SOURCES={
 rgb:{label:'Full RGB',note:'Modern sRGB at 320 × 200. No palette restriction.'},
 amiga:{label:'Amiga · 32 colors',note:'320 × 200, up to 32 colors selected from the 12-bit RGB grid. Ordinary low-resolution palette; no HAM, EHB or Copper changes.'},
 c64:{label:'C64 · multicolor',note:'160 × 200 double-width pixels. Each 4 × 8 cell uses a shared background plus three local colors. Colodore palette. This conversion produces RGB; the visual studio offers an optional PAL signal stage.'},
 ega:{label:'EGA · palette study',note:'Up to 16 colors selected from 64. A palette study on this 320 × 200 canvas; the EGA 16-of-64 hardware mode uses 640 × 350.'},
 rgbi:{label:'RGBI · 16 colors',note:'A conventional RGBI palette with the monitor’s brown mapping. Inspired by Tandy/PC displays; no composite artifacts.'},
 mono:{label:'Monochrome · 1 bit',note:'Two source levels. Pick green, amber or RGB separately. This is a color study, not a Hercules 720 × 348 timing model.'}
};
export const DISPLAYS={
 rgb:{label:'RGB · fine stripes',mask:true,pitch:.6,fill:.8,sx:.22,sy:.2,tint:null},
 soft:{label:'RGB · soft stripes',mask:true,pitch:1.2,fill:.85,sx:.36,sy:.3,tint:null},
 clean:{label:'RGB · no mask',mask:false,pitch:1,fill:1,sx:.2,sy:.2,tint:null},
 green:{label:'Monochrome · green',mask:false,pitch:1,fill:1,sx:.22,sy:.2,tint:[.24,1,.38]},
 white:{label:'Monochrome · white',mask:false,pitch:1,fill:1,sx:.22,sy:.2,tint:[.76,.895,1]},
 paper:{label:'Monochrome · paper',mask:false,pitch:1,fill:1,sx:.22,sy:.2,tint:[1,.98,.91]},
 amber:{label:'Monochrome · amber',mask:false,pitch:1,fill:1,sx:.22,sy:.2,tint:[1,.5,.12]}
};
// Björn Ottosson's public-domain linear-sRGB → Oklab transform (2021 matrices).
export function oklab([r,g,b]){const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];}
const distance=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
// Deterministic, population-weighted median cut; centroids snap to the source DAC grid.
export function adaptivePalette(bytes,count,levels){
 const histogram=new Map();
 for(let i=0;i<bytes.length;i+=4){const q=[0,1,2].map(c=>Math.round(bytes[i+c]/255*(levels-1))),key=q.join(',');const old=histogram.get(key);if(old)old.n++;else histogram.set(key,{q,n:1});}
 let boxes=[[...histogram.values()]];
 const info=box=>{const ranges=[0,1,2].map(c=>Math.max(...box.map(v=>v.q[c]))-Math.min(...box.map(v=>v.q[c])));const axis=ranges.indexOf(Math.max(...ranges));return {axis,score:ranges[axis]*box.reduce((s,v)=>s+v.n,0)};};
 while(boxes.length<count){let best=-1,score=0;boxes.forEach((b,i)=>{const s=info(b).score;if(b.length>1&&s>score){score=s;best=i;}});if(best<0)break;
  const box=boxes.splice(best,1)[0],axis=info(box).axis;box.sort((a,b)=>a.q[axis]-b.q[axis]);const half=box.reduce((s,v)=>s+v.n,0)/2;let n=0,k=0;while(k<box.length-1&&n<half)n+=box[k++].n;boxes.push(box.slice(0,k),box.slice(k));
 }
 const colors=boxes.map(b=>{const n=b.reduce((s,v)=>s+v.n,0);return [0,1,2].map(c=>Math.round(b.reduce((s,v)=>s+v.q[c]*v.n,0)/n)/(levels-1));});
 return [...new Map(colors.map(c=>[c.join(','),c])).values()];
}
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
export function transform(bytes,w,h,mode='rgb',dither=0){
 if(!SOURCES[mode]||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||bytes.length!==w*h*4)throw Error('Invalid source image.');
 if(mode==='rgb'){
  const output=new Uint8ClampedArray(bytes);
  for(let i=3;i<output.length;i+=4)output[i]=255;
  return {bytes:output,width:w,height:h,palette:null,indices:null,background:null,cells:[]};
 }
 if(mode==='c64'&&(w%4||h%8))throw Error('C64 multicolor requires complete 4 × 8 cells.');
 const palette=mode==='c64'?C64:mode==='rgbi'?RGBI:mode==='mono'?[[0,0,0],[1,1,1]]:mode==='amiga'?adaptivePalette(bytes,32,16):adaptivePalette(bytes,16,4);
 const colors=palette.map(c=>oklab(c.map(decode))),indices=new Uint8Array(w*h),cells=[];
 // Decode each input byte once per dither phase, including clamping at the rails.
 const levels=Array.from(BAYER,rank=>{
  const offset=(rank/16-.46875)*.16*clamp(dither);
  return Float64Array.from({length:256},(_,i)=>decode(clamp(i/255+offset)));
 });
 const costs=mode==='c64'?new Float64Array(w*h*16):null,counts=new Uint32Array(16);
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const lut=levels[(y%4)*4+x%4],j=i*4;
  const target=oklab([lut[bytes[j]],lut[bytes[j+1]],lut[bytes[j+2]]]);
  let best=Infinity;
  for(let c=0;c<colors.length;c++){
   const error=distance(target,colors[c]);
   if(costs)costs[16*i+c]=error;
   if(error<best){best=error;indices[i]=c;}
  }
  if(costs)counts[indices[i]]++;
 }
 let background=null;
 if(costs){
  background=counts.indexOf(Math.max(...counts));
  // Greedy cell selection reuses all 16 distances. Strict comparison preserves tie order.
  const pixels=new Uint32Array(32);
  for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=4){
   const allowed=[background];
   for(let k=0;k<32;k++){
    const i=pixels[k]=(y+(k>>2))*w+x+(k%4);
    indices[i]=background;
   }
   while(allowed.length<4){
    let chosen=-1,best=Infinity;
    for(let c=0;c<16;c++){
     if(allowed.includes(c))continue;
     let sum=0;
     for(let k=0;k<32;k++){
      const i=pixels[k];
      sum+=Math.min(costs[16*i+indices[i]],costs[16*i+c]);
     }
     if(sum<best){best=sum;chosen=c;}
    }
    allowed.push(chosen);
    for(const i of pixels)if(costs[16*i+chosen]<costs[16*i+indices[i]])indices[i]=chosen;
   }
   cells.push(allowed);
  }
 }
 const scale=mode==='c64'?2:1,output=new Uint8ClampedArray(w*scale*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,c=palette[indices[i]];for(let xx=0;xx<scale;xx++){const j=(y*w*scale+x*scale+xx)*4;for(let k=0;k<3;k++)output[j+k]=Math.round(c[k]*255);output[j+3]=255;}}
 return {bytes:output,width:w*scale,height:h,palette,indices,background,cells};
}
export function excitation(bytes,{transfer='srgb',gamma=2.4,display='rgb',drive=1}={}){
 const d=DISPLAYS[display];if(!d||!['srgb','power'].includes(transfer)||!(gamma>=1.8&&gamma<=2.8)||!(drive>=0&&drive<=1))throw Error('Invalid excitation parameters.');
 const out=new Float32Array(bytes.length);
 for(let i=0;i<bytes.length;i+=4){let v=[0,1,2].map(c=>transfer==='srgb'?decode(bytes[i+c]/255):(bytes[i+c]/255)**gamma);if(d.tint){const y=v[0]*.2126+v[1]*.7152+v[2]*.0722;v=d.tint.map(c=>c*y);}for(let c=0;c<3;c++)out[i+c]=v[c]*drive;out[i+3]=1;}
 return out;
}
export function beamProfile(n,p){const d=DISPLAYS[p.display];return {...d,sx:Math.min(.65,(d.sx+n/4*.28)*(p.beamScale??1)),sy:Math.min(.6,(d.sy+n/4*.25)*(p.beamScale??1)),shift:0,phase:p.phase??0};}
export function splitBands(src,p){const bands=Array.from({length:5},()=>new Float32Array(src.length));const mono=!!DISPLAYS[p.display].tint;
 for(let i=0;i<src.length;i+=4)for(let c=0;c<3;c++){// Independent guns; one common spot for monochrome light.
  const q=clamp((mono?Math.max(src[i],src[i+1],src[i+2]):src[i+c])*p.spread)*4;
  for(let n=0;n<5;n++)bands[n][i+c]=src[i+c]*Math.max(0,1-Math.abs(q-n));
 }return bands;}
export function colorReference(src,sw,sh,w,h,p){const out=new Float32Array(w*h*4),gain=DISPLAYS[p.display].mask?3/DISPLAYS[p.display].fill:1;
 splitBands(src,p).forEach((band,n)=>{const r=reference(band,w,h,beamProfile(n,p),'coupled',{sourceWidth:sw,sourceHeight:sh});for(let i=0;i<out.length;i++)if(i%4!==3)out[i]+=r[i]*gain;});
 for(let i=3;i<out.length;i+=4)out[i]=1;return out;
}
