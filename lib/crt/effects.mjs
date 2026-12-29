import {checkEffects,checkEffectTime} from './effects-model.mjs';
const VS=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const FS=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D source;uniform vec2 size,clockMix,phases;uniform ivec2 clockFrames;uniform float textureAmount,grain,band,weave,width;uniform uint seed;uniform bool signalStage;out vec4 color;
float hashNoise(ivec2 p,int frame,uint salt){uint h=uint(p.x)*374761393u ^ uint(p.y)*668265263u ^ uint(frame)*2246822519u ^ salt;h=(h^(h>>13))*1274126177u;h=h^(h>>16);return float(h>>8)/16777215.*2.-1.;}
float noise(vec2 p,int frame,uint salt){ivec2 a=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashNoise(a,frame,salt),hashNoise(a+ivec2(1,0),frame,salt),f.x),mix(hashNoise(a+ivec2(0,1),frame,salt),hashNoise(a+1,frame,salt),f.x),f.y);}
float movingNoise(vec2 p,int frame,float blend,uint salt){return mix(noise(p,frame,salt),noise(p,frame+1,salt),blend);}
vec3 fetchSignal(ivec2 p){if(p.x<0||p.x>=int(size.x))return vec3(0);return texelFetch(source,p,0).rgb;}
void main(){vec2 uv=gl_FragCoord.xy/size;ivec2 p=ivec2(gl_FragCoord.xy);vec3 v;
 if(signalStage){float offset=weave*(.72*movingNoise(vec2(1.7,uv.y*7.),clockFrames.y,clockMix.y,seed+17u)+.28*sin(uv.y*12.+phases.x));float sx=float(p.x)+offset;int x=int(floor(sx));v=mix(fetchSignal(ivec2(x,p.y)),fetchSignal(ivec2(x+1,p.y)),fract(sx));v=clamp(v+grain*movingNoise(gl_FragCoord.xy,clockFrames.x,clockMix.x,seed+73u),0.,1.);}
 else {float d=abs(fract(uv.y-phases.y+.5)-.5);float envelope=d<width/2.? .5+.5*cos(d*6.28318530718/width):0.;float roll=1.+band*(envelope-width/2.);float fine=min(1.,min(size.x/640.,size.y/480.)),coarse=min(1.,min(size.x/160.,size.y/120.));float surface=1.+textureAmount*(.26*fine*noise(uv*vec2(640,480),0,seed)+.1*coarse*noise(uv*vec2(160,120),0,seed+41u));v=texelFetch(source,p,0).rgb*roll*surface;}
 color=vec4(v,1);
}`;
/** Optional, stateless WebGL2 effects stage. Owns only its program/VAO/targets. */
export function createEffects(gl) {
  if(!gl || !gl.getExtension('EXT_color_buffer_float')) throw Error('Effects require WebGL2 with float render targets.');
  const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const pr=gl.createProgram(),targets=new Map(),vao=gl.createVertexArray();let disposed=false;
  for(const [type,code] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]) {
    const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);gl.deleteProgram(pr);gl.deleteVertexArray(vao);throw Error(message);}
    gl.attachShader(pr,s);gl.deleteShader(s);
  }
  gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){const message=gl.getProgramInfoLog(pr);gl.deleteProgram(pr);gl.deleteVertexArray(vao);throw Error(message);}
  const locations=Object.fromEntries(['source','size','clockFrames','clockMix','phases','textureAmount','grain','band','weave','width','seed','signalStage'].map(k=>[k,gl.getUniformLocation(pr,k)]));
  function release(o){gl.deleteFramebuffer(o.framebuffer);gl.deleteTexture(o.texture);}
  return {
    render(source,w,h,time,input,stage='signal') {
      if(disposed) throw Error('Effects have been disposed.');
      if(gl.isContextLost()) throw Error('Graphics context lost.');
      const p=checkEffects(input);checkEffectTime(time);
      if(!['signal','surface'].includes(stage)) throw Error('Unknown effect stage.');
      if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>limit||h>limit) throw Error('Invalid effect dimensions.');
      if(stage==='signal' ? p.grain===0&&p.weave===0 : p.texture===0&&p.band===0) return source;
      let o=targets.get(stage);
      gl.activeTexture(gl.TEXTURE0);
      if(!o||o.w!==w||o.h!==h) {
        if(o){if(o.texture===source)throw Error('Effect input must not be its own output.');release(o);targets.delete(stage);}
        const texture=gl.createTexture(),framebuffer=gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
        o={texture,framebuffer,w,h};
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){release(o);throw Error('Incomplete effects framebuffer.');}
        targets.set(stage,o);
      }
      if(source===o.texture)throw Error('Effect input must not be its own output.');
      gl.useProgram(pr);gl.bindVertexArray(vao);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);
      gl.bindFramebuffer(gl.FRAMEBUFFER,o.framebuffer);gl.viewport(0,0,w,h);gl.bindTexture(gl.TEXTURE_2D,source);
      gl.uniform1i(locations.source,0);gl.uniform2f(locations.size,w,h);const ticks=[time*24,time*.6],fractions=ticks.map(x=>x-Math.floor(x));gl.uniform2i(locations.clockFrames,...ticks.map(Math.floor));gl.uniform2f(locations.clockMix,...fractions.map(x=>x*x*(3-2*x)));gl.uniform2f(locations.phases,(time*1.9)%(2*Math.PI),((time*p.speed+.18)%1+1)%1);gl.uniform1f(locations.textureAmount,p.texture);
      for(const key of ['grain','band','weave','width'])gl.uniform1f(locations[key],p[key]);
      gl.uniform1ui(locations.seed,p.seed);gl.uniform1i(locations.signalStage,stage==='signal');gl.drawArrays(gl.TRIANGLES,0,3);
      return o.texture;
    },
    dispose(){if(disposed)return;for(const o of targets.values())release(o);targets.clear();gl.deleteVertexArray(vao);gl.deleteProgram(pr);disposed=true;}
  };
}
