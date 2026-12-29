import {GPU} from '../spatial-lab/gpu.mjs';

// Same exponential recurrence as the temporal lab, with a source texture input.
// Local phase avoids accumulating large absolute float timestamps.
const TEMPORAL = `#version 300 es
precision highp float;
uniform sampler2D oldState, inputTex;
uniform float dt, phase, tau;
layout(location=0) out vec4 nextState;
layout(location=1) out vec4 meanLight;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 float T=1./60., offset=(float(p.y)+(float(p.x)+.5)/SOURCE_WIDTH.)/SOURCE_HEIGHT.*T;
 vec3 old=texelFetch(oldState,p,0).rgb, drive=texelFetch(inputTex,p,0).rgb;
 float decay=exp(-dt/tau);
 vec3 end=old*decay, area=old*tau*(1.-decay);
 float first=offset-phase; first+=ceil(-first/T)*T;
 for(int i=0;i<8;i++){
   float t=first+float(i)*T; if(t>=dt)break;
   float d=exp(-(dt-t)/tau); end+=drive*T/tau*d; area+=drive*T*(1.-d);
 }
 nextState=vec4(end,1); meanLight=vec4(area/dt,1);
}`;
export class ReaderRenderer {
  constructor(canvas,w,h) {
    this.gpu=new GPU(canvas,{sourceWidth:w,sourceHeight:h});
    const g=this.gl=this.gpu.gl; this.w=w; this.h=h; this.input=this.gpu.source;
    this.program=this.gpu.program(TEMPORAL);
    this.states=[this.gpu.texture(w,h),this.gpu.texture(w,h)]; this.mean=this.gpu.texture(w,h);
    this.fbos=this.states.map(t=>{const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT1,g.TEXTURE_2D,this.mean,0);g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Temporal framebuffer unavailable');return f;});
    this.params={sx:.3,sy:.3,pitch:1,phase:0,fill:1,shift:0,mask:false}; this.reset();
  }
  reset() {const zero=new Float32Array(this.w*this.h*4); for(const t of this.states)this.gpu.upload(t,this.w,this.h,zero); this.index=0;this.phase=0;}
  upload(data) {this.gpu.upload(this.input,this.w,this.h,data);}
  advance(dt,tau=.024) {
    if (!(dt>0 && dt<=.1)) throw Error('Reader interval must be in (0, 100 ms].');
    const g=this.gl,p=this.program,next=1-this.index;g.useProgram(p);g.bindFramebuffer(g.FRAMEBUFFER,this.fbos[next]);g.viewport(0,0,this.w,this.h);
    for(const [key,v] of Object.entries({dt,phase:this.phase,tau}))g.uniform1f(g.getUniformLocation(p,key),v);
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.states[this.index]);g.uniform1i(g.getUniformLocation(p,'oldState'),0);
    g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.input);g.uniform1i(g.getUniformLocation(p,'inputTex'),1);
    g.drawArrays(g.TRIANGLES,0,3);g.activeTexture(g.TEXTURE0);this.index=next;this.phase=(this.phase+dt)%(1/60);
  }
  draw(w,h,persistence,exposure=.85) {
    const s=this.gpu; s.resize(w,h);s.source=persistence?this.mean:this.input;
    s.render(this.params,3);s.display(2,.5,exposure);
  }
  readTemporal() {const g=this.gl,out=new Float32Array(this.w*this.h*4);g.bindFramebuffer(g.FRAMEBUFFER,this.fbos[this.index]);g.readBuffer(g.COLOR_ATTACHMENT1);g.readPixels(0,0,this.w,this.h,g.RGBA,g.FLOAT,out);return out;}
  dispose() {const g=this.gl;for(const f of this.fbos)g.deleteFramebuffer(f);for(const t of [...this.states,this.mean])g.deleteTexture(t);g.deleteProgram(this.program);this.gpu.source=this.input;this.gpu.dispose();}
}
