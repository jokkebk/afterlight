import {reference, cellIntegral, cdf} from './spatial-model.mjs';

export const PROFILES = 5;
export const SOURCE_WIDTH = 192, SOURCE_HEIGHT = 120;
export function profile(i) {
  const q = i / (PROFILES - 1);
  return {sx: .18 + .47*q, sy: .16 + .42*q, mask: false, shift: 0, pitch: 1, phase: 0, fill: 1};
}
export function shares(drive, broadening = 1) {
  const q = Math.max(0, Math.min(1, drive*broadening))*(PROFILES-1);
  return Array.from({length: PROFILES}, (_, i) => Math.max(0, 1-Math.abs(q-i)));
}

// A frame packet is linear RGB held for one source period. The progressive raster
// deposits each source cell once, at timestamp + ((y + (x+.5)/width)/height)*duration.
// Frame timestamps, output integration intervals, and browser callbacks are separate.
export function segments(a, b, hz) {
  if (!Number.isFinite(a+b+hz) || a < 0 || b <= a || b-a > .100001 || hz < 24 || hz > 144)
    throw Error('Expected a finite interval of at most 100 ms and a source rate of 24–144 Hz.');
  const result = [];
  for (let k=Math.floor(a*hz+1e-9); k/hz < b-1e-12; k++) {
    const start=Math.max(a,k/hz), end=Math.min(b,(k+1)/hz);
    if (end>start) result.push({index:k, a:start-k/hz, b:end-k/hz, duration:1/hz});
  }
  return result;
}
export function checkFrame(frame, index, hz, w, h) {
  if (!Number.isFinite(frame.timestamp) || !Number.isFinite(frame.duration) || frame.width!==w || frame.height!==h || !(frame.data instanceof Float32Array) || frame.data.length!==w*h*4 ||
      Math.abs(frame.timestamp-index/hz)>1e-9 || Math.abs(frame.duration-1/hz)>1e-9)
    throw Error('Source packet dimensions or timestamps do not match the requested frame.');
}
export function advanceSample(old, drive, event, a, b, duration, tau) {
  const dt=b-a, decay=Math.exp(-dt/tau);
  let end=old*decay, area=old*tau*(-Math.expm1(-dt/tau));
  if (event>=a && event<b) {
    const age=b-event, energy=drive*duration;
    end+=energy/tau*Math.exp(-age/tau);
    area+=energy*(-Math.expm1(-age/tau));
  }
  return {end, area};
}

// Independent finite-history sum; does not use the GPU recurrence or segment scheduler.
export function historyReference(source, a, b, p) {
  const {width:w,height:h,hz}=source;
  const bands=Array.from({length:PROFILES},()=>new Float32Array(w*h*4));
  for(let k=0;k/hz<b;k++) {
    const f=source.frame(k);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
      const j=(y*w+x)*4, t=f.timestamp+(y+(x+.5)/w)/h*f.duration;
      if(t>=b)continue;
      const amplitude=f.duration*Math.exp(-Math.max(0,a-t)/p.tau)*(-Math.expm1(-(b-Math.max(a,t))/p.tau))/(b-a);
      const weights=shares(Math.max(...f.data.subarray(j,j+3)),p.broadening);
      for(let n=0;n<PROFILES;n++)for(let c=0;c<3;c++)bands[n][j+c]+=f.data[j+c]*weights[n]*amplitude;
    }
  }
  return bands;
}
export function spatialReference(bands,w,h,sw,sh) {
  const out=new Float32Array(w*h*4);
  bands.forEach((band,n)=>{
    const r=reference(band,w,h,profile(n),'coupled',{sourceWidth:sw,sourceHeight:sh});
    for(let j=0;j<out.length;j++)if(j%4!==3)out[j]+=r[j];
  });
  for(let j=3;j<out.length;j+=4)out[j]=1;
  return out;
}
export function splitFrame(data,broadening) {
  const bands=Array.from({length:PROFILES},()=>new Float32Array(data.length));
  for(let j=0;j<data.length;j+=4){const ww=shares(Math.max(...data.subarray(j,j+3)),broadening);for(let n=0;n<PROFILES;n++)for(let c=0;c<3;c++)bands[n][j+c]=data[j+c]*ww[n];}
  return bands;
}
// Direct continuously varying Gaussian widths, for measuring the bank approximation.
// The five-profile mixture is not mathematically identical to this continuous model.
export function continuousReference(data,w,h,sw,sh,broadening) {
  const out=new Float32Array(w*h*4),dx=sw/w,dy=sh/h;
  for(let j=0;j<sh;j++)for(let i=0;i<sw;i++) {
    const at=(j*sw+i)*4, drive=Math.max(...data.subarray(at,at+3));if(!drive)continue;
    const q=Math.min(1,drive*broadening),sx=.18+.47*q,sy=.16+.42*q;
    for(let y=0;y<h;y++) {
      const wy=(cdf(((y+1)*dy-j-.5)/sy)-cdf((y*dy-j-.5)/sy))/dy;if(!wy)continue;
      for(let x=0;x<w;x++) {
        const weight=wy*cellIntegral(x*dx,(x+1)*dx,i,sx)/dx;
        for(let c=0;c<3;c++)out[(y*w+x)*4+c]+=data[at+c]*weight;
      }
    }
  }
  for(let j=3;j<out.length;j+=4)out[j]=1;
  return out;
}
