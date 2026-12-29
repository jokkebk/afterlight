import {GPU} from '../spatial-lab/gpu.mjs';
import {SW,SH,base} from './model.mjs';
const FS=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D oldState,baseTex;uniform vec2 interval;uniform float tau,sourceHz;uniform int scene,mode;
layout(location=0) out vec4 nextState;layout(location=1) out vec4 meanLight;
float drive(ivec2 p,int k){
 if(scene==0)return .7;
 if(scene==1)return k==int(floor(.5*sourceHz))&&p.x>=64&&p.x<128&&p.y>=35&&p.y<85?.8:0.;
 if(scene==2){int left=10+int(floor(float(k)*65./sourceHz))%${SW-25};return p.x>=left&&p.x<left+7&&p.y>=20&&p.y<100?.8:0.;}
 int x=(p.x+int(floor(float(k)*28./sourceHz)))%${SW};return texelFetch(baseTex,ivec2(x,p.y),0).r;
}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float a=interval.x,b=interval.y,dt=b-a,T=1./sourceHz,offset=(float(p.y)+(float(p.x)+.5)/${SW}.)/${SH}.*T;
 float old=texelFetch(oldState,p,0).r,d=exp(-dt/tau),end=old*d,area=old*tau*(1.-d);int first=max(0,int(ceil((a-offset)/T)));
 for(int i=0;i<16;i++){int k=first+i;float t=float(k)*T+offset;if(t>=b)break;if(t<a)continue;float E=drive(p,k)*T,decay=exp(-(b-t)/tau);end+=E/tau*decay;area+=E*(1.-decay);}
 float v=mode==1?end:mode==2?drive(p,int(floor((b-.0000001)*sourceHz))):area/dt;
 nextState=vec4(vec3(end),1);meanLight=vec4(vec3(v),1);
}`;
export class Temporal {
 constructor(canvas){this.spatial=new GPU(canvas);const s=this.spatial,g=this.gl=s.gl;s.resize(576,360);this.base=s.source;s.upload(this.base,SW,SH,base);this.program=s.program(FS);this.states=[s.texture(SW,SH),s.texture(SW,SH)];this.mean=s.texture(SW,SH);this.fbos=this.states.map(t=>{const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT1,g.TEXTURE_2D,this.mean,0);g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Incomplete temporal framebuffer.');return f;});this.zero=new Float32Array(SW*SH*4);this.reset();this.spatialParams={sx:.3,sy:.25,pitch:.9,phase:.13,fill:.8,shift:0,mask:false};}
 reset(){this.index=0;for(const t of this.states)this.spatial.upload(t,SW,SH,this.zero);this.spatial.upload(this.mean,SW,SH,this.zero);}
 step(a,b,p,mode=0){if(!(b>a)||b-a>16/p.sourceHz)throw Error('Temporal interval exceeds the bounded event batch.');const g=this.gl,pr=this.program,next=1-this.index;g.useProgram(pr);g.bindFramebuffer(g.FRAMEBUFFER,this.fbos[next]);g.viewport(0,0,SW,SH);g.uniform2f(g.getUniformLocation(pr,'interval'),a,b);g.uniform1f(g.getUniformLocation(pr,'tau'),p.tau);g.uniform1f(g.getUniformLocation(pr,'sourceHz'),p.sourceHz);g.uniform1i(g.getUniformLocation(pr,'scene'),['steady','pulse','bar','scroll'].indexOf(p.scene));g.uniform1i(g.getUniformLocation(pr,'mode'),mode);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.states[this.index]);g.uniform1i(g.getUniformLocation(pr,'oldState'),0);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.base);g.uniform1i(g.getUniformLocation(pr,'baseTex'),1);g.drawArrays(g.TRIANGLES,0,3);g.activeTexture(g.TEXTURE0);this.index=next;}
 draw(){const s=this.spatial;s.source=this.mean;s.render(this.spatialParams,3);s.display(2,.5,.7);}
 read(){const g=this.gl,a=new Float32Array(SW*SH*4);g.bindFramebuffer(g.FRAMEBUFFER,this.fbos[this.index]);g.readBuffer(g.COLOR_ATTACHMENT1);g.readPixels(0,0,SW,SH,g.RGBA,g.FLOAT,a);if(g.getError()!==g.NO_ERROR)throw Error('Temporal readback failed.');return a;}
 async benchmark(p){const g=this.gl,e=this.spatial.timer;if(!e)return {gpuMs:null,samples:0};this.reset();for(let i=0;i<3;i++)this.step(i/60,(i+1)/60,p);const samples=[];for(let i=3;i<27;i++){const q=g.createQuery();g.beginQuery(e.TIME_ELAPSED_EXT,q);this.step(i/60,(i+1)/60,p);g.endQuery(e.TIME_ELAPSED_EXT);g.flush();let ready=false;for(let j=0;j<120;j++){if(g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE)){ready=true;break;}await new Promise(r=>setTimeout(r,8));}if(ready&&!g.getParameter(e.GPU_DISJOINT_EXT))samples.push(g.getQueryParameter(q,g.QUERY_RESULT)/1e6);g.deleteQuery(q);}samples.sort((a,b)=>a-b);return {gpuMs:samples.length?{median:samples[Math.floor(samples.length/2)],p95:samples[Math.ceil(samples.length*.95)-1]}:null,samples:samples.length,rawMs:samples,scope:'Temporal MRT update only at 192x120; excludes spatial reconstruction, upload, readback, display and browser scheduling.'};}
}
