import {Optics} from './optics.mjs';
import {GPU} from '../spatial-gpu.mjs';
import {DISPLAYS,beamProfile} from './model.mjs';
const ENCODED_BAND=`#version 300 es
precision highp float;
uniform highp sampler2D source;
uniform float drive,spread,gamma,band,convergence;
uniform bool encoded,powerTransfer,monochrome;
uniform vec3 tint;
out vec4 color;
vec3 linearAt(ivec2 p){
 if(p.x<0||p.x>=textureSize(source,0).x)return vec3(0);
 vec3 v=texelFetch(source,p,0).rgb;
 if(!encoded)return v;
 v=powerTransfer?pow(v,vec3(gamma)):mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(vec3(.04045),v));
 if(monochrome)v=tint*dot(v,vec3(.2126,.7152,.0722));
 return v*drive;
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 vec3 v=linearAt(p);
 if(convergence>0.&&!monochrome){
  vec2 q=gl_FragCoord.xy/vec2(textureSize(source,0))*2.-1.;
  float shift=convergence*min(1.,dot(q,q));
  v.r=mix(v.r,linearAt(p-ivec2(1,0)).r,shift);
  v.b=mix(v.b,linearAt(p+ivec2(1,0)).b,shift);
 }
 vec3 q=clamp((monochrome?vec3(max(v.r,max(v.g,v.b))):v)*spread,0.,1.)*4.;
 color=vec4(v*max(vec3(0),1.-abs(q-band)),0);
}`;
// Held-frame color renderer: no source cadence or phosphor-history claims.
export class ColorRenderer {
 constructor(canvas,sw=320,sh=200,w=960,h=720,alpha=false){if(w<sw||h<sh)throw Error('Output must be at least source size.');this.gpu=new GPU(canvas,{sourceWidth:sw,sourceHeight:sh,alpha});const s=this.gpu;s.resize(w,h);
  this.band=s.program(ENCODED_BAND);
  this.scratch=s.target(sw,sh);
 }
 render(src,p){
  const s=this.gpu;
  s.upload(s.source,s.sw,s.sh,src);
  this.renderEncoded(s.source,p,false);
 }
 renderEncoded(texture,p,encoded=true){
  const s=this.gpu,g=s.gl,d=DISPLAYS[p.display],pr=this.band;
  g.useProgram(pr);
  for(const [key,value] of Object.entries({convergence:p.convergence??0,drive:p.drive??1,spread:p.spread,gamma:p.gamma??2.4}))
   g.uniform1f(g.getUniformLocation(pr,key),value);
  g.uniform1i(g.getUniformLocation(pr,'encoded'),encoded);
  g.uniform1i(g.getUniformLocation(pr,'powerTransfer'),p.transfer==='power');
  g.uniform1i(g.getUniformLocation(pr,'monochrome'),!!d.tint);
  g.uniform3fv(g.getUniformLocation(pr,'tint'),d.tint??[1,1,1]);
  s.reconstruct([0,1,2,3,4].map(n=>beamProfile(n,p)),n=>{
   g.useProgram(pr);
   g.bindFramebuffer(g.FRAMEBUFFER,this.scratch.f);
   g.viewport(0,0,s.sw,s.sh);
   g.activeTexture(g.TEXTURE0);
   g.bindTexture(g.TEXTURE_2D,texture);
   g.uniform1f(g.getUniformLocation(pr,'band'),n);
   g.drawArrays(g.TRIANGLES,0,3);
   return this.scratch.t;
  },d.mask?3/d.fill:1);
 }
 draw(exposure=1,optics=null){if(!optics){this.gpu.display(2,.5,exposure);return;}this.optics??=new Optics(this.gpu);this.optics.render(this.gpu.output.t,optics,exposure);this.optics.draw();}
 read(){return this.gpu.read();}
 dispose(){this.optics?.dispose();this.gpu.gl.deleteProgram(this.band);this.gpu.dispose();}
}
