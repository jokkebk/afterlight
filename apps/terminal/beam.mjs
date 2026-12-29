import {beamProfile,DISPLAYS} from '../../lib/crt/internal/color/model.mjs';
import {xWeight,cdf} from '../../lib/crt/internal/spatial-model.mjs';
import {createEffects} from '../../lib/crt/index.mjs';

// For this 1:1, unmasked raster the integrated spot weights are translation
// invariant. At spread .24 the band coordinate is in [0,.96], so just two
// of the five beam profiles can emit. At this scale the tails past ±1 cell
// are below a display code. Keep the general renderer for other inputs.
export function kernels(p){
  if(p.spread!==.24||p.drive!==1||p.beamScale!==.75||p.transfer!=='srgb'||DISPLAYS[p.display].mask)return;
  return [0,1].map(n=>{
    const d=beamProfile(n,p);
    const x=[0,1].map(i=>xWeight(0,1,i,d,0));
    const y=[0,1].map(i=>cdf((.5-i)/d.sy)-cdf((-.5-i)/d.sy));
    return [x[0]*y[0],x[1]*y[0],x[0]*y[1],x[1]*y[1]];
  });
}
const EXCITE=`#version 300 es
precision highp float;
uniform highp sampler2D source;
uniform vec3 tint;
uniform vec4 faults;
out vec4 color;
vec3 linearAt(ivec2 p){
 if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,textureSize(source,0))))return vec3(0);
 vec3 v=texelFetch(source,p,0).rgb;
 return mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(vec3(.04045),v));
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 vec3 v=linearAt(p);
 if(faults.x>0.||faults.y>0.){
   vec3 l=linearAt(p-ivec2(1,0)),r=linearAt(p+ivec2(1,0));
   vec2 q=gl_FragCoord.xy/vec2(textureSize(source,0))*2.-1.;
   float shift=faults.x*min(1.,dot(q,q));
   if(tint.r==0.)v.rb=mix(v.rb,vec2(l.r,r.b),shift);
   else v=mix(v,(l+r)*.5,shift*.67);
   v=mix(v,(l+r+linearAt(p-ivec2(0,1))+linearAt(p+ivec2(0,1)))*.25,faults.y);
 }
 if(faults.z>0.){
   // Spread the reflection over the trailing edge instead of copying
   // the glyph a whole character further along the line.
   vec3 a=linearAt(p-ivec2(1,0)),b=linearAt(p-ivec2(2,0));
   vec3 c=linearAt(p-ivec2(3,0)),d=linearAt(p-ivec2(4,0));
   v=mix(v,.09*a+.24*b+.45*c+.22*d,faults.z)+faults.w*(b-d);
 }
 v=clamp(v,0.,1.);
 if(tint.r!=0.)v=tint*dot(v,vec3(.2126,.7152,.0722));
 color=vec4(v,1);
}`;
const SPOT=`#version 300 es
precision highp float;
uniform highp sampler2D source;
uniform vec4 low,high;
uniform bool mono;
uniform vec2 mask;
out vec4 color;
vec3 deposit(ivec2 p,float a,float b){
 if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,textureSize(source,0))))return vec3(0);
 vec3 v=texelFetch(source,p,0).rgb;
 vec3 q=mono?vec3(max(max(v.r,v.g),v.b)):v;
 return v*mix(vec3(a),vec3(b),q*.96);
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy),x=ivec2(1,0),y=ivec2(0,1);
 vec3 v=deposit(p,low.x,high.x)+deposit(p-x,low.y,high.y)+deposit(p+x,low.y,high.y)
   +deposit(p-y,low.z,high.z)+deposit(p+y,low.z,high.z)
   +deposit(p-x-y,low.w,high.w)+deposit(p-x+y,low.w,high.w)
   +deposit(p+x-y,low.w,high.w)+deposit(p+x+y,low.w,high.w);
 if(mask.x>0.)v*=1.+mask.x*cos(float(p.y)*2.0943951);
 if(mask.y>0.){
   // Resolve the dark wires even at desk scale. Each group has a
   // common luminance gap with three narrower colour lobes inside.
   float u=(float(p.x)+.5)*1.25663706;
   float gap=1.-.84*pow(.5+.5*cos(u),3.);
   vec3 stripe=mono?vec3(1.):1.+.62*cos(u+vec3(-1.57,-3.14,-4.71));
   v*=mix(vec3(1.),gap*stripe*1.16,mask.y);
 }
 color=vec4(v,1);
}`;
const TRACE=`#version 300 es
precision highp float;
uniform highp sampler2D source,history;
uniform float retention;
out vec4 color;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 color=vec4(max(texelFetch(source,p,0).rgb,retention*texelFetch(history,p,0).rgb),1);
}`;

// A slow luminous front with a longer phosphor wake. Distances are
// measured on the curved tube's flat raster, whose first row is the top.
const FIELD=`#version 300 es
precision highp float;
uniform highp sampler2D source;
uniform vec3 tint;
uniform float gain;
uniform vec4 field;
out vec4 color;
void main(){
 vec2 size=vec2(textureSize(source,0)),uv=gl_FragCoord.xy/size;
 float behind=fract(field.x-uv.y+.5)-.5;
 float front=exp(-abs(behind)*(behind>0.?21.:105.));
 float core=exp(-25000.*behind*behind);
 float pull=field.y*(front-.32*exp(-190.*behind*behind));
 vec2 pos=uv+vec2(pull/size.x,0.);
 vec3 v;
 if(field.z!=0.){
   // A local deflection and colour-purity error. A single gun can bend
   // too, but cannot split into red, green and blue.
   vec2 r=(uv-vec2(.5+field.w*.20,.38+.08*field.w))*vec2(1.33,1.);
   float strength=field.z*exp(-3.8*dot(r,r));
   pos+=strength*(vec2(-r.y,r.x)*.089+vec2(.006,-.003));
   v=texture(source,pos).rgb;
   if(tint.r==0.){
     vec2 fringe=vec2(2.4,-.8)*strength/size;
     v.rb=vec2(texture(source,pos+fringe).r,texture(source,pos-fringe).b);
     float bias=strength*(.74-2.7*r.x);
     v*=1.+bias*vec3(.44,-.38,.48);
     v+=abs(bias)*.012*(bias>0.?vec3(.8,.08,1.):vec3(.08,.94,.46));
   }else v*=1.+strength*.2;
 }else v=texture(source,pos).rgb;
 vec3 phosphor=tint.r==0.?vec3(.73,.92,1.):tint;
 float light=gain*(.68*front+.32*core);
 v*=1.+light*.68;
 v+=light*.047*phosphor*(1.-1.25*(uv.x-.5)*(uv.x-.5));
 color=vec4(v,1);
}`;

export const pulseSeconds=2;
function pulseStart(p,slot){
  const jitter=Math.sin(slot*78.23+(p.period??0))*4851.37;
  return 17*slot+5+6*(jitter-Math.floor(jitter));
}
// When magnetism is the only motion, sleep between the two-second pulses.
export function pulseDelay(p,seconds){
  const slot=Math.floor(seconds/17),start=pulseStart(p,slot);
  if(seconds<start)return start-seconds;
  if(seconds<start+pulseSeconds)return 0;
  return pulseStart(p,slot+1)-seconds;
}
export function fieldAt(p,seconds,manualAge=Infinity){
  const phase=p.sweep||p.pull?(.12+seconds/p.period)%1:0;
  const slot=Math.floor(seconds/17);
  const manual=manualAge<pulseSeconds;
  const age=manual?manualAge:p.previewPulse??(seconds-pulseStart(p,slot));
  const strength=manual?1:p.magnet;
  const ring=strength&&age>0&&age<pulseSeconds
    ?strength*Math.min(1,age*9)*(1-age/pulseSeconds)**2*Math.cos((age-.12)*9):0;
  return [phase,p.pull??0,ring,manual||slot%2===0?1:-1];
}

// These targets belong to the cabinet GPU and are released with it.
// Half-float filtering is available even without 32-bit float filtering.
function halfFloat(g,target){
  const {t,w,h}=target;
  g.bindTexture(g.TEXTURE_2D,t);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,w,h,0,g.RGBA,g.HALF_FLOAT,null);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  return target;
}

export class TerminalBeam {
  constructor(cabinet){
    this.cabinet=cabinet;
    const s=cabinet.gpu;
    const g=s.gl;
    halfFloat(g,s.intermediate);
    halfFloat(g,s.output);
    this.excite=s.program(EXCITE);
    this.spot=s.program(SPOT);
  }
  resize(w,h){
    const s=this.cabinet.gpu;
    if(s.w===w&&s.h===h)return;
    s.w=s.sw=w;s.h=s.sh=h;
    for(const target of [s.intermediate,s.output,this.history,this.swept]){
      if(target)halfFloat(s.gl,Object.assign(target,{w,h}));
    }
    this.params=null;
  }
  render(texture,p,seconds,rows,expired=false,changed=true,manualAge=Infinity,previewAge){
    const c=this.cabinet,s=c.gpu,g=s.gl;
    let pr=this.excite;
    const at=name=>c.location(pr,name);
    if(p!==this.params){
      this.params=p;
      this.weights=kernels(p);
      this.last=null;
      changed=true;
      rows=null;
    }
    if(!this.weights||s.w!==s.sw||s.h!==s.sh)return c.renderEncoded(texture,p);
    const noisy=p.effects&&(p.effects.grain||p.effects.weave);
    const refreshNoise=noisy&&(changed||p.snowHz!==0);
    if(refreshNoise){
      c.effects??=createEffects(g);
      // The shared shader interpolates 24 noise patterns per second.
      // Only the signal gets this clock. Sweep and decay use real time.
      const clock=(seconds*(p.snowHz??24)/24)%86400;
      texture=c.effects.render(texture,s.w,s.h,clock,p.effects,'signal');
    }
    // Reuse the steady beam for sweep, pulse and decay frames.
    if(changed||refreshNoise){
      const tint=DISPLAYS[p.display].tint;
      // A changed row also influences its neighbours through focus and spot.
      const clip=pad=>{
        if(!rows||p.trail)return;
        const lo=Math.max(0,rows[0]-pad);
        g.enable(g.SCISSOR_TEST);
        g.scissor(0,lo,s.w,Math.min(s.h,rows[1]+pad)-lo);
      };
      clip(1);
      g.useProgram(pr);
      g.uniform3fv(at('tint'),tint??[0,0,0]);
      g.uniform4f(at('faults'),p.convergence??0,p.soft??0,p.echo??0,p.ring??0);
      c.pass(pr,texture,p.video?s.output:s.intermediate);
      // In optical mode the final fragment reconstructs the projected beam.
      // Keep native samples intact until then, even when panning at 16×.
      if(!p.video){
        clip(2);
        pr=this.spot;g.useProgram(pr);
        g.uniform4fv(at('low'),this.weights[0]);g.uniform4fv(at('high'),this.weights[1]);
        g.uniform1i(at('mono'),!!tint);
        g.uniform2f(at('mask'),p.scan??0,p.grille??0);
        c.pass(pr,s.intermediate.t,s.output);
      }
      if(rows)g.disable(g.SCISSOR_TEST);
    }
    if(p.trail){
      this.trace??=s.program(TRACE);
      this.history??=halfFloat(g,s.target(s.w,s.h));
      pr=this.trace;g.useProgram(pr);
      // The old image was held until this input, even after a long pause.
      const dt=seconds-this.last;
      const decay=Math.exp(-(previewAge??(changed?Math.min(dt,.05):dt))/p.trail);
      g.uniform1f(at('retention'),expired||this.last==null||decay>1?0:decay);
      c.bind(pr,'history',this.history.t,1);
      c.pass(pr,s.output.t,s.intermediate);
      [this.history,s.intermediate]=[s.intermediate,this.history];
      this.last=seconds;
    }
    let light=p.trail?this.history.t:s.output.t;
    if(p.sweep||p.pull||p.magnet||manualAge<pulseSeconds){
      this.field??=s.program(FIELD);
      this.swept??=halfFloat(g,s.target(s.w,s.h));
      pr=this.field;g.useProgram(pr);
      g.uniform3fv(at('tint'),DISPLAYS[p.display].tint??[0,0,0]);
      g.uniform1f(at('gain'),p.sweep??0);
      g.uniform4fv(at('field'),fieldAt(p,seconds,manualAge));
      c.pass(pr,light,this.swept);
      light=this.swept.t;
    }
    c.finish(p,light,seconds);
  }
  dispose(){
    const gl=this.cabinet.gpu.gl;
    for(const pr of [this.excite,this.spot,this.trace,this.field])if(pr)gl.deleteProgram(pr);
  }
}
