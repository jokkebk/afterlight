// Authored appearance model, not a fitted electrical or camera simulation.
export const EFFECT_DEFAULTS = Object.freeze({texture: .16, grain: .012, band: .035, weave: .18, speed: .085, width: .28, seed: 1973});
export const EFFECT_PRESETS = Object.freeze({
  off: Object.freeze({...EFFECT_DEFAULTS, texture: 0, grain: 0, band: 0, weave: 0}),
  subtle: EFFECT_DEFAULTS,
  exaggerated: Object.freeze({...EFFECT_DEFAULTS, texture: .65, grain: .085, band: .4, weave: 2.8, speed: .14, width: .22})
});
export function checkEffects(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Effects must be an object.');
  const result = {...EFFECT_DEFAULTS, ...input};
  const bounds = {texture: [0, 1], grain: [0, .16], band: [0, .65], weave: [0, 5], speed: [-.4, .4], width: [.08, .8], seed: [0, 65535]};
  for (const [key, value] of Object.entries(result)) {
    if (!Object.hasOwn(bounds,key) || !Number.isFinite(value) || value < bounds[key][0] || value > bounds[key][1]) throw Error('Invalid effect: ' + key);
  }
  if (!Number.isInteger(result.seed)) throw Error('Seed must be an integer.');
  return result;
}
export const fract = x => x - Math.floor(x);
const mix = (a,b,t) => a + (b-a)*t;
const smooth = t => t*t*(3-2*t);
export function hash(x,y,frame,seed) {
  let h = (Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(frame, 2246822519) ^ seed) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return (h >>> 8) / 16777215 * 2 - 1;
}
export function noise(x,y,frame,seed) {
  const ix=Math.floor(x),iy=Math.floor(y),fx=smooth(fract(x)),fy=smooth(fract(y));
  return mix(mix(hash(ix,iy,frame,seed),hash(ix+1,iy,frame,seed),fx),mix(hash(ix,iy+1,frame,seed),hash(ix+1,iy+1,frame,seed),fx),fy);
}
export function movingNoise(x,y,time,rate,seed) {
  const f=time*rate,k=Math.floor(f);
  return mix(noise(x,y,k,seed),noise(x,y,k+1,seed),smooth(fract(f)));
}
export function lineOffset(v,time,p) {
  return p.weave * (.72*movingNoise(1.7,v*7,time,.6,p.seed+17)+.28*Math.sin(v*12+time*1.9));
}
export function rollingGain(v,time,p) {
  const d=Math.abs(fract(v-time*p.speed-.18+.5)-.5);
  const envelope=d<p.width/2 ? .5+.5*Math.cos(d*Math.PI*2/p.width) : 0;
  // Subtract the envelope's spatial mean: turning up roll does not add DC gain.
  return 1+p.band*(envelope-p.width/2);
}
export function textureGain(u,v,w,h,p) {
  // Two tube-fixed lattices. Fade unresolved fine structure instead of aliasing.
  const fine=Math.min(1,w/640,h/480),coarse=Math.min(1,w/160,h/120);
  return 1+p.texture*(.26*fine*noise(u*640,v*480,0,p.seed)+.1*coarse*noise(u*160,v*120,0,p.seed+41));
}
export function checkEffectTime(time) {
  if (!Number.isFinite(time) || time<0 || time>86400) throw Error('Effect time must be within 0–86400 seconds.');
}
/** Row zero is top. Signal input/output is encoded RGB; surface is linear light. */
export function effectReference(source,w,h,time,input,stage) {
  const p=checkEffects(input);checkEffectTime(time);
  if (!['signal','surface'].includes(stage)) throw Error('Unknown effect stage.');
  if (!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||source.length!==w*h*4) throw Error('Invalid effect source.');
  const output=new Float32Array(source.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const i=(y*w+x)*4,u=(x+.5)/w,v=(y+.5)/h;
    if(stage==='signal') {
      const sx=x+lineOffset(v,time,p),a=Math.floor(sx),f=fract(sx);
      const grain=p.grain*movingNoise(x+.5,y+.5,time,24,p.seed+73);
      for(let c=0;c<3;c++) {
        const left=a<0||a>=w?0:source[(y*w+a)*4+c],right=a+1<0||a+1>=w?0:source[(y*w+a+1)*4+c];
        output[i+c]=Math.max(0,Math.min(1,mix(left,right,f)+grain));
      }
    } else {
      const gain=rollingGain(v,time,p)*textureGain(u,v,w,h,p);
      for(let c=0;c<3;c++)output[i+c]=source[i+c]*gain;
    }
    output[i+3]=1;
  }
  return output;
}
