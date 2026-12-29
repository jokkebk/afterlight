import {checkSignal,lowpass,PAL} from './model.mjs';
const COMMON=`precision highp float;precision highp int;
uniform sampler2D inputTex,filteredTex,decodedTex;uniform float kernel[49],lumaKernel[25],phase,saturation,crosstalk,delay;uniform int width;
vec2 wave(int x,int y){float a=(float((x-112)%64)+.5)*6.28318530718*9./64.+phase*6.28318530718;float parity=y%2==0?1.:-1.;return vec2(cos(a)*parity,sin(a));}
vec3 yuv(int x,int y){vec3 rgb=texelFetch(inputTex,ivec2(clamp((x-112)/4,0,width-1),y),0).rgb;float Y=dot(rgb,vec3(.299,.587,.114));return vec3(Y,.492*(rgb.b-Y)*saturation,.877*(rgb.r-Y)*saturation);}
out vec4 color;`;
const FILTER=`#version 300 es
${COMMON}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 v=vec3(0);for(int j=-24;j<=24;j++){vec3 s=yuv(p.x+j,p.y);v.yz+=s.yz*kernel[j+24];if(abs(j)<=12)v.x+=s.x*lumaKernel[j+12];}color=vec4(v,1);}`;
const DECODE=`#version 300 es
${COMMON}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 v=vec4(0);int n=textureSize(filteredTex,0).x;for(int j=-24;j<=24;j++){int x=clamp(p.x+j,0,n-1);vec3 f=texelFetch(filteredTex,ivec2(x,p.y),0).rgb;vec2 w=wave(x,p.y);float C=dot(f.yz,w);v+=vec4(2.*(f.x+C)*w,2.*C*w)*kernel[j+24];}color=v;}`;
const REDUCE=`#version 300 es
${COMMON}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 v=vec3(0);for(int k=0;k<4;k++){int x=112+p.x*4+k;vec3 f=texelFetch(filteredTex,ivec2(x,p.y),0).rgb;vec4 d=texelFetch(decodedTex,ivec2(x,p.y),0);float Y=0.;if(crosstalk>0.)for(int j=-12;j<=12;j++){ivec2 at=ivec2(x+j,p.y);vec3 t=texelFetch(filteredTex,at,0).rgb;vec2 uv=texelFetch(decodedTex,at,0).rg;Y+=(t.x+dot(t.yz-uv,wave(x+j,p.y)))*lumaKernel[j+12];}v+=vec3(mix(f.x,Y,crosstalk),mix(d.ba,d.rg,crosstalk))*.25;}color=vec4(v,1);}`;
const OUTPUT=`#version 300 es
precision highp float;uniform sampler2D inputTex;uniform float delay;out vec4 color;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 v=texelFetch(inputTex,p,0).rgb;v.yz=mix(v.yz,texelFetch(inputTex,ivec2(p.x,max(0,p.y-1)),0).yz,delay*.5);vec3 rgb=vec3(v.x+v.z/.877,v.x-(.114/.587)*v.y/.492-(.299/.587)*v.z/.877,v.x+v.y/.492);color=vec4(floor(clamp(rgb,0.,1.)*255.+.5)/255.,1);}`;
// Same-context textures: normal rendering never reads pixels back to JavaScript.
export class SignalGPU {
 constructor(gpu,w=320,h=200){this.gpu=gpu;this.gl=gpu.gl;this.w=w;this.h=h;const g=this.gl;if(w*4+224>g.getParameter(g.MAX_TEXTURE_SIZE))throw Error('Signal texture exceeds this device limit.');this.programs=[FILTER,DECODE,REDUCE,OUTPUT].map(s=>gpu.program(s));this.filtered=gpu.target(w*4+224,h);this.decoded=gpu.target(w*4+224,h);this.reduced=gpu.target(w,h);this.source=this.bytesTexture();this.output=this.bytesTexture();this.framebuffer=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.framebuffer);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.output,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Signal output unavailable.');}
 bytesTexture(){const g=this.gl,t=g.createTexture();g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,t);for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.NEAREST],[g.TEXTURE_MAG_FILTER,g.NEAREST],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,this.w,this.h,0,g.RGBA,g.UNSIGNED_BYTE,null);return t;}
 upload(bytes){if(bytes.length!==this.w*this.h*4)throw Error('Signal source dimensions do not match.');const g=this.gl;g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.source);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.texSubImage2D(g.TEXTURE_2D,0,0,0,this.w,this.h,g.RGBA,g.UNSIGNED_BYTE,bytes);}
 render(params){const p=checkSignal(params);if(p.path==='rgb')return this.source;const g=this.gl,k=lowpass(p.bandwidth/(PAL.pixelClockMHz*4)),ky=lowpass(.115,12);const targets=[this.filtered,this.decoded,this.reduced,{f:this.framebuffer,w:this.w,h:this.h}];// Avoid sampling an attached draw texture, even through an unused binding.
 const dither=g.isEnabled(g.DITHER);g.disable(g.DITHER);
 try{this.programs.forEach((pr,i)=>{g.useProgram(pr);const target=targets[i];g.bindFramebuffer(g.FRAMEBUFFER,target.f);g.viewport(0,0,target.w,target.h);for(const [unit,name,t] of [[0,'inputTex',i===3?this.reduced.t:this.source],[1,'filteredTex',this.filtered.t],[2,'decodedTex',this.decoded.t]]){g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t===target.t?null:t);g.uniform1i(g.getUniformLocation(pr,name),unit);}g.uniform1fv(g.getUniformLocation(pr,'kernel'),k);g.uniform1fv(g.getUniformLocation(pr,'lumaKernel'),ky);g.uniform1i(g.getUniformLocation(pr,'width'),this.w);for(const key of ['phase','saturation','delay'])g.uniform1f(g.getUniformLocation(pr,key),p[key]);g.uniform1f(g.getUniformLocation(pr,'crosstalk'),p.path==='pal'?p.crosstalk:0);g.drawArrays(g.TRIANGLES,0,3);});}finally{if(dither)g.enable(g.DITHER);g.activeTexture(g.TEXTURE0);}return this.output;
 }
 read(){const g=this.gl,b=new Uint8Array(this.w*this.h*4);g.bindFramebuffer(g.FRAMEBUFFER,this.framebuffer);g.readPixels(0,0,this.w,this.h,g.RGBA,g.UNSIGNED_BYTE,b);return b;}
 dispose(){const g=this.gl;for(const p of this.programs)g.deleteProgram(p);g.deleteTexture(this.source);g.deleteTexture(this.output);g.deleteFramebuffer(this.framebuffer);for(const t of [this.filtered,this.decoded,this.reduced]){g.deleteTexture(t.t);g.deleteFramebuffer(t.f);}this.gpu.targets=this.gpu.targets.filter(t=>![this.filtered,this.decoded,this.reduced].includes(t));}
}
