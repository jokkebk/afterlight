import {ColorRenderer} from '../color-lab/gpu.mjs';
import {excitation,colorReference} from '../color-lab/model.mjs';
import {SignalGPU} from '../signal-lab/gpu.mjs';
import {signalImage} from '../signal-lab/model.mjs';
import {LOOKS} from './looks.mjs';
import {ReaderRenderer} from './renderer.mjs';
import {reference,metrics} from '../spatial-lab/model.mjs';
document.getElementById('run').onclick=()=>{
 const results=[];
 try{
  for(const [sw,sh,w,h] of [[37,23,74,46],[64,48,192,144],[192,120,384,240]]){
   const r=new ReaderRenderer(document.getElementById('canvas'),sw,sh),src=new Float32Array(sw*sh*4);
   for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){const i=(y*sw+x)*4;src[i]=(x%7)/8;src[i+1]=y%3?.3:0;src[i+2]=(x+y)%2?.7:0;src[i+3]=1;}
   r.params.sx=r.params.sy=sw===37?.15:sw===64?.5:.3;r.upload(src);r.draw(w,h,false);
   const cpu=reference(src,w,h,r.params,'coupled',{sourceWidth:sw,sourceHeight:sh}),m=metrics(cpu,r.gpu.read());
   results.push({kind:'spatial',source:[sw,sh],output:[w,h],metrics:m,pass:m.maxAbsolute<.001&&m.rmse<.0001});
   // Independently sum all events, including changing drive between intervals.
   const history=[],tau=sw===37?.005:sw===64?.06:.024,intervals=[1/60,1/144,1/50,1/90,1/30,1/60];let time=0;
   for(let n=0;n<intervals.length;n++){
    const dt=intervals[n],drive=src.map((v,i)=>i%4===3?1:v*(n%2?.2:1));
    r.upload(drive);r.advance(dt,tau);history.push({a:time,b:time+dt,drive});time+=dt;
   }
   const a=time-intervals.at(-1),b=time,out=new Float32Array(src.length),T=1/60;
   for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
    const offset=(y+(x+.5)/sw)/sh*T,i=(y*sw+x)*4;
    for(let k=0;k*T+offset<b;k++){
     const t=k*T+offset,drive=history.find(q=>t>=q.a-1e-12&&t<q.b-1e-12)?.drive;
     if(!drive)throw Error('Missing source event');
     const weight=T*(Math.exp(-Math.max(a-t,0)/tau)-Math.exp(-(b-t)/tau))/(b-a);
     for(let c=0;c<3;c++)out[i+c]+=drive[i+c]*weight;
    }
    out[i+3]=1;
   }
   const tm=metrics(out,r.readTemporal());results.push({kind:'temporal changing input',source:[sw,sh],metrics:tm,pass:tm.maxAbsolute<.001&&tm.rmse<.0001});
   if(r.gl.getError()!==r.gl.NO_ERROR)throw Error('WebGL error');r.dispose();
  }
  const color=new ColorRenderer(document.getElementById('canvas'),32,24,96,72),signal=new SignalGPU(color.gpu,32,24),bytes=new Uint8ClampedArray(32*24*4);
  for(let i=0;i<bytes.length;i++)bytes[i]=i%4===3?255:(i*37)%256;
  signal.upload(bytes);
  for(const look of [...LOOKS,{...LOOKS[8],id:'focus-min',focus:.5},{...LOOKS[8],id:'focus-max',focus:2}]){
   const p={display:look.display,drive:.85,spread:look.spread,beamScale:look.focus,transfer:'srgb',gamma:2.4,phase:0},decoded=signalImage(bytes,32,24,{path:look.signal});
   color.renderEncoded(signal.render({path:look.signal}),p);const expected=colorReference(excitation(decoded,p),32,24,96,72,p),m=metrics(expected,color.read());results.push({kind:'GPU reading look',look:look.id,parameters:p,metrics:m,pass:m.maxAbsolute<.003&&m.rmse<.0003});
  }
  if(color.gpu.gl.getError()!==color.gpu.gl.NO_ERROR)throw Error('Color pipeline WebGL error');signal.dispose();color.dispose();
  // Full large-tier source sizes: CPU signal/excitation vs GPU, with the shared
  // spatial renderer on both paths (the small cases above independently test it).
  for(const [sw,sh,path] of [[960,720,'rgb'],[960,600,'pal']]){
   const r=new ColorRenderer(document.getElementById('canvas'),sw,sh),s=new SignalGPU(r.gpu,sw,sh),bytes=new Uint8ClampedArray(sw*sh*4);
   for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){const i=(y*sw+x)*4;bytes[i]=x%256;bytes[i+1]=y%256;bytes[i+2]=(x+y)%256;bytes[i+3]=255;}
   const p={display:'rgb',drive:.85,spread:.6,beamScale:.8,transfer:'srgb',gamma:2.4,phase:0};r.render(excitation(signalImage(bytes,sw,sh,{path}),p),p);const expected=r.read();s.upload(bytes);r.renderEncoded(s.render({path}),p);const m=metrics(expected,r.read());results.push({kind:'Large-tier CPU signal/excitation vs GPU; shared spatial path',source:[sw,sh],path,metrics:m,pass:m.maxAbsolute<.03&&m.rmse<.002});
   if(r.gpu.gl.getError()!==r.gpu.gl.NO_ERROR)throw Error('Large-tier WebGL error');s.dispose();r.dispose();
  }
  document.getElementById('report').textContent=JSON.stringify({created:new Date().toISOString(),userAgent:navigator.userAgent,pass:results.every(r=>r.pass),results},null,2);
 }catch(e){document.getElementById('report').textContent=e.stack;}
};
