// Repeatable measurements of the authored model, not hardware calibration.
import {signalImage,PAL} from './model.mjs';
import {cpus} from 'node:os';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const w=320,h=200,source=new Uint8ClampedArray(w*h*4);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=x%2?230:25;source.set([v,v,v,255],(y*w+x)*4);}
const chroma=b=>{let s=0;for(let i=0;i<b.length;i+=4)s+=Math.abs(b[i]-b[i+2]);return s/(w*h);};
const paths=['rgb','yc','pal'].map(path=>{const p={path,delay:0,crosstalk:1};signalImage(source,w,h,p);const times=[];let result;for(let i=0;i<5;i++){const t=performance.now();result=signalImage(source,w,h,p);times.push(performance.now()-t);}return {path,meanAbsoluteRedBlueDifference:chroma(result),cpuMs:times,medianCpuMs:times.toSorted((a,b)=>a-b)[2]};});
console.log(JSON.stringify({created:new Date().toISOString(),model:PAL.model,sourceSha256:createHash('sha256').update(readFileSync(new URL('./model.mjs',import.meta.url))).digest('hex'),runtime:process.version,platform:process.platform,architecture:process.arch,cpu:cpus()[0].model,size:[w,h],pattern:'Alternating opaque grayscale pixels: 25 / 230',settings:{delay:0,crosstalk:1},conditions:'One warm-up and five synchronous CPU calls per path. Excludes palette conversion, CRT rendering, GPU execution and browser callbacks.',paths},null,2));
