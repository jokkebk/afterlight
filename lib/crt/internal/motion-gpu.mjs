import {GPU} from './spatial-gpu.mjs';
import {PROFILES,profile,segments,checkFrame} from './motion-model.mjs';

const UPDATE=`#version 300 es
precision highp float;
uniform sampler2D oldState, oldArea, inputTex;
uniform float start, finish, period, tau, broadening, band;
uniform bool clearArea, held;
layout(location=0) out vec4 nextState;
layout(location=1) out vec4 nextArea;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec3 drive=texelFetch(inputTex,p,0).rgb;
  float q=clamp(max(drive.r,max(drive.g,drive.b))*broadening,0.,1.)*4.;
  drive*=max(0.,1.-abs(q-band));
  if(held){nextState=vec4(0);nextArea=vec4(drive,1);return;}
  float dt=finish-start,d=exp(-dt/tau);
  vec3 old=texelFetch(oldState,p,0).rgb;
  vec3 end=old*d,area=old*tau*(1.-d);
  float event=(float(p.y)+(float(p.x)+.5)/SOURCE_WIDTH.)/SOURCE_HEIGHT.*period;
  if(event>=start && event<finish){float decay=exp(-(finish-event)/tau);end+=drive*period/tau*decay;area+=drive*period*(1.-decay);}
  if(!clearArea)area+=texelFetch(oldArea,p,0).rgb;
  nextState=vec4(end,1);nextArea=vec4(area,1);
}`;
export class MotionRenderer {
  constructor(canvas,sw,sh,w,h) {
    if(w<sw||h<sh)throw Error('This experiment supports output at source size or larger.');
    this.gpu=new GPU(canvas,{sourceWidth:sw,sourceHeight:sh});
    const s=this.gpu,g=this.gl=s.gl;s.resize(w,h);
    this.input=s.source;this.program=s.program(UPDATE);
    this.bands=[];this.index=0;this.duration=1;
    for(let n=0;n<PROFILES;n++) {
      const states=[s.texture(sw,sh),s.texture(sw,sh)],areas=[s.texture(sw,sh),s.texture(sw,sh)];
      const fbos=states.map((t,i)=>{
        const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);
        g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);
        g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT1,g.TEXTURE_2D,areas[i],0);
        g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);
        if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Incomplete profile history framebuffer.');
        return f;
      });
      this.bands.push({states,areas,fbos});
    }
    this.reset();
  }
  reset(){const s=this.gpu,zero=new Float32Array(s.sw*s.sh*4);for(const b of this.bands)for(const t of [...b.states,...b.areas])s.upload(t,s.sw,s.sh,zero);this.index=0;this.end=0;}
  bind(program,name,texture,unit){const g=this.gl;g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,texture);g.uniform1i(g.getUniformLocation(program,name),unit);}
  update(frame,segment,p,first,held=false) {
    const s=this.gpu,g=this.gl,pr=this.program,next=1-this.index;
    g.activeTexture(g.TEXTURE0);s.upload(this.input,s.sw,s.sh,frame.data);
    g.useProgram(pr);g.viewport(0,0,s.sw,s.sh);
    for(const [name,value] of Object.entries({start:segment.a,finish:segment.b,period:segment.duration,tau:p.tau,broadening:p.broadening}))g.uniform1f(g.getUniformLocation(pr,name),value);
    g.uniform1i(g.getUniformLocation(pr,'clearArea'),+first);g.uniform1i(g.getUniformLocation(pr,'held'),+held);
    for(let n=0;n<PROFILES;n++){
      const band=this.bands[n];g.bindFramebuffer(g.FRAMEBUFFER,band.fbos[next]);
      g.uniform1f(g.getUniformLocation(pr,'band'),n);
      this.bind(pr,'inputTex',this.input,0);this.bind(pr,'oldState',band.states[this.index],1);this.bind(pr,'oldArea',band.areas[this.index],2);
      g.drawArrays(g.TRIANGLES,0,3);
    }
    this.index=next;g.activeTexture(g.TEXTURE0);
  }
  advance(source,a,b,p) {
    if(Math.abs(a-this.end)>1e-8)throw Error('Output intervals must be contiguous; reset before seeking.');
    if(!(p.tau>=.002&&p.tau<=.08)||!(p.broadening>=0&&p.broadening<=1))throw Error('Parameters outside the tested domain.');
    const parts=segments(a,b,source.hz),s=this.gpu;
    if(p.persistence){
      parts.forEach((part,i)=>{const frame=source.frame(part.index);checkFrame(frame,part.index,source.hz,s.sw,s.sh);this.update(frame,part,p,i===0);});
      this.duration=b-a;
    }else{
      const part=parts.at(-1),frame=source.frame(part.index);checkFrame(frame,part.index,source.hz,s.sw,s.sh);
      this.update(frame,part,p,true,true);this.duration=1;
    }
    this.end=b;
  }
  reconstruct(fixed=false) {
    this.gpu.reconstruct(this.bands.map((_,n)=>profile(fixed?0:n)),n=>this.bands[n].areas[this.index],1/this.duration);
  }
  draw(exposure=1){this.gpu.display(2,.5,exposure);}
  read(){return this.gpu.read();}
  readBands(){const s=this.gpu,g=this.gl;return this.bands.map(b=>{const data=new Float32Array(s.sw*s.sh*4);g.bindFramebuffer(g.FRAMEBUFFER,b.fbos[this.index]);g.readBuffer(g.COLOR_ATTACHMENT1);g.readPixels(0,0,s.sw,s.sh,g.RGBA,g.FLOAT,data);for(let i=0;i<data.length;i++)if(i%4!==3)data[i]/=this.duration;return data;});}
  dispose(){const s=this.gpu,g=this.gl;for(const b of this.bands){for(const t of [...b.states,...b.areas])g.deleteTexture(t);for(const f of b.fbos)g.deleteFramebuffer(f);}g.deleteProgram(this.program);s.dispose();}
}
