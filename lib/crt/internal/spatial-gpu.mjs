import {SW,SH,cdf,xWeight} from './spatial-model.mjs';
const VS=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const COMMON=`precision highp float;
precision highp int;
uniform sampler2D sourceTex;
uniform vec2 size;
uniform float sx,sy,pitch,phase,fillAmount,shift;
uniform int maskEnabled,quality;
out vec4 color;
float cdf(float x){if(x<=-8.)return 0.;if(x>=8.)return 1.;float z=abs(x),t=1./(1.+.2316419*z);float p=.3989422804014327*exp(-z*z*.5)*t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));return x>=0.?1.-p:p;}
float primitive(float x){if(x>8.*sx)return x;if(x< -8.*sx)return 0.;return x*cdf(x/sx)+sx*.3989422804014327*exp(-.5*x*x/(sx*sx));}
float integral(float a,float b,float j){if(b<=j-8.*sx||a>=j+1.+8.*sx)return 0.;return max(0.,primitive(b-j)-primitive(a-j)-primitive(b-j-1.)+primitive(a-j-1.));}
float maskPoint(float x,int c){float q=fract((x-phase)/pitch);return abs(q-(float(c)+.5)/3.)<fillAmount/6.?1.:0.;}
float coverage(float a,float b,int c){float total=0.;float first=floor((a-phase)/pitch)-1.;for(int k=0;k<10;k++){float center=phase+(first+float(k)+(float(c)+.5)/3.)*pitch;float lo=max(a,center-pitch*fillAmount/6.),hi=min(b,center+pitch*fillAmount/6.);total+=max(0.,hi-lo);}return total/(b-a);}
float coupled(float a,float b,float j,int c){float total=0.;float first=floor((a-phase)/pitch)-1.;for(int k=0;k<10;k++){float center=phase+(first+float(k)+(float(c)+.5)/3.)*pitch;float lo=max(a,center-pitch*fillAmount/6.),hi=min(b,center+pitch*fillAmount/6.);if(hi>lo)total+=integral(lo,hi,j);}return total/(b-a);}
`;
const HORIZONTAL=`#version 300 es
${COMMON}
void main(){int y=int(gl_FragCoord.y);float a=floor(gl_FragCoord.x)*SOURCE_WIDTH./size.x+shift,b=a+SOURCE_WIDTH./size.x;vec3 v=vec3(0);int first=int(floor(a))-6;
vec3 m=vec3(1);if(maskEnabled==1)for(int c=0;c<3;c++)m[c]=quality==2?maskPoint((a+b)*.5,c):coverage(a,b,c);
for(int k=0;k<15;k++){int j=first+k;if(j<0||j>=SOURCE_WIDTH)continue;vec3 w=vec3(integral(a,b,float(j))/(b-a))*m;
if(maskEnabled==1&&quality==0)for(int c=0;c<3;c++)w[c]=coupled(a,b,float(j),c);
v+=texelFetch(sourceTex,ivec2(j,y),0).rgb*w;}
color=vec4(v,1);}`;
const CACHED=`#version 300 es
${COMMON}
uniform sampler2D weightsTex;
void main(){int x=int(gl_FragCoord.x),y=int(gl_FragCoord.y);float a=float(x)*SOURCE_WIDTH./size.x+shift;int first=int(floor(a))-6;vec3 v=vec3(0);for(int k=0;k<15;k++){int j=first+k;if(j<0||j>=SOURCE_WIDTH)continue;v+=texelFetch(sourceTex,ivec2(j,y),0).rgb*texelFetch(weightsTex,ivec2(x,k),0).rgb;}color=vec4(v,1);}`;
const VERTICAL=`#version 300 es
${COMMON}
void main(){int x=int(gl_FragCoord.x);float a=floor(gl_FragCoord.y)*SOURCE_HEIGHT./size.y,b=a+SOURCE_HEIGHT./size.y;int first=int(floor(a))-6;vec3 v=vec3(0);
for(int k=0;k<15;k++){int j=first+k;if(j<0||j>=SOURCE_HEIGHT)continue;float w=(cdf((b-float(j)-.5)/sy)-cdf((a-float(j)-.5)/sy))/(b-a);v+=texelFetch(sourceTex,ivec2(x,j),0).rgb*w;}
color=vec4(v,1);}`;
// Each row uses the same vertical kernel across the entire scanline.
// Combine all five profiles directly, without five full-resolution images.
const SUM=`#version 300 es
precision highp float;
uniform highp sampler2D b0,b1,b2,b3,b4,rows;
uniform float gain;
out vec4 color;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 vec3 light=vec3(0);
 for(int i=0;i<11;i++){
   vec4 w=texelFetch(rows,ivec2(i*2,p.y),0);
   vec2 tail=texelFetch(rows,ivec2(i*2+1,p.y),0).rg;
   ivec2 q=ivec2(p.x,int(tail.y));
   light+=texelFetch(b0,q,0).rgb*w.r+texelFetch(b1,q,0).rgb*w.g
         +texelFetch(b2,q,0).rgb*w.b+texelFetch(b3,q,0).rgb*w.a+texelFetch(b4,q,0).rgb*tail.x;
 }
 color=vec4(gain*light,1);
}`;
const DISPLAY=`#version 300 es
precision highp float;
uniform sampler2D referenceTex,fastTex;uniform vec2 size;uniform float wipe,exposure;uniform int viewMode;out vec4 color;
vec3 encode(vec3 x){x=clamp(x,0.,1.);return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(vec3(.0031308),x));}
void main(){ivec2 p=ivec2(int(gl_FragCoord.x),int(size.y)-1-int(gl_FragCoord.y));vec3 a=texelFetch(referenceTex,p,0).rgb,b=texelFetch(fastTex,p,0).rgb;vec3 v=viewMode==1?a:viewMode==2?b:viewMode==3?abs(a-b)*12.:gl_FragCoord.x/size.x<wipe?a:b;color=vec4(encode(v*(viewMode==3?1.:exposure)),1.);}`;
export class GPU {
 constructor(canvas,{sourceWidth=SW,sourceHeight=SH,alpha=false}={}){this.sw=sourceWidth;this.sh=sourceHeight;this.canvas=canvas;const gl=this.gl=canvas.getContext('webgl2',{alpha,antialias:false,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL2 is unavailable.');if(!gl.getExtension('EXT_color_buffer_float'))throw Error('Float render targets are unavailable.');this.timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');this.hp=this.program(HORIZONTAL);this.vp=this.program(VERTICAL);this.cp=this.program(CACHED);this.dp=this.program(DISPLAY);this.targets=[];this.source=this.texture(this.sw,this.sh);this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);this.info={renderer:gl.getParameter(gl.RENDERER),vendor:gl.getParameter(gl.VENDOR),version:gl.getParameter(gl.VERSION),timerAvailable:!!this.timer};}
 program(fs){fs=fs.replaceAll('SOURCE_WIDTH',String(this.sw)).replaceAll('SOURCE_HEIGHT',String(this.sh));const g=this.gl,p=g.createProgram();for(const [type,code] of [[g.VERTEX_SHADER,VS],[g.FRAGMENT_SHADER,fs]]){const s=g.createShader(type);g.shaderSource(s,code);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(p,s);g.deleteShader(s);}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p;}
 texture(w,h,data=null){const g=this.gl,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,w,h,0,g.RGBA,g.FLOAT,data);return t;}
 target(w,h){const g=this.gl,t=this.texture(w,h),f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Incomplete float framebuffer.');const o={t,f,w,h};this.targets.push(o);return o;}
 releaseTargets(){
  const g=this.gl;
  if(this.banks){
   for(const bank of this.banks.slice(1))g.deleteTexture(bank.weights);
   g.deleteTexture(this.rows);g.deleteProgram(this.sum);
   this.banks=null;this.rowKey=null;
  }
  for(const {f,t} of this.targets){g.deleteFramebuffer(f);g.deleteTexture(t);}
  this.targets=[];this.reference=null;
  if(this.weights)g.deleteTexture(this.weights);
 }
 resize(w,h){
  if(w===this.w&&h===this.h)return;
  this.releaseTargets();
  this.weights=this.texture(w,15);this.weightKey=null;
  this.canvas.width=this.w=w;this.canvas.height=this.h=h;
  this.intermediate=this.target(w,this.sh);
  this.output=this.target(w,h);
 }
 get ref(){return this.reference??=this.target(this.w,this.h);}
 upload(t,w,h,data){const g=this.gl;g.bindTexture(g.TEXTURE_2D,t);g.texSubImage2D(g.TEXTURE_2D,0,0,0,w,h,g.RGBA,g.FLOAT,data);}
 params(program,p,quality){const g=this.gl;g.useProgram(program);g.uniform2f(g.getUniformLocation(program,'size'),this.w,this.h);for(const key of ['sx','sy','pitch','phase','shift'])g.uniform1f(g.getUniformLocation(program,key),p[key]);g.uniform1f(g.getUniformLocation(program,'fillAmount'),p.fill);g.uniform1i(g.getUniformLocation(program,'maskEnabled'),+p.mask);g.uniform1i(g.getUniformLocation(program,'quality'),quality);g.uniform1i(g.getUniformLocation(program,'sourceTex'),0);}
 pass(program,input,target,p,quality){const g=this.gl;this.params(program,p,quality);g.bindFramebuffer(g.FRAMEBUFFER,target.f);g.viewport(0,0,target.w,target.h);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,input);g.drawArrays(g.TRIANGLES,0,3);}
 ensureWeights(p,bank=this){const key=JSON.stringify([this.w,p.sx,p.pitch,p.phase,p.fill,p.shift,p.mask]);if(key===bank.weightKey)return;const start=performance.now(),data=new Float32Array(this.w*15*4),dx=this.sw/this.w;for(let x=0;x<this.w;x++){const a=x*dx+p.shift,b=a+dx,first=Math.floor(a)-6;for(let k=0;k<15;k++)for(let c=0;c<3;c++)data[(k*this.w+x)*4+c]=xWeight(a,b,first+k,p,c);}this.upload(bank.weights,this.w,15,data);bank.weightKey=key;this.weightsBuildMs=performance.now()-start;}
 // The five-profile paths have fixed dimensions and sy <= .6 source rows.
 // With output >= source, ±5 about the midpoint covers the full ±8σ support.
 reconstruct(profiles,input,gain){
  const g=this.gl;
  if(!this.banks){
   this.sum=this.program(SUM);
   this.rows=this.texture(22,this.h);
   this.banks=profiles.map((_,n)=>n?{weights:this.texture(this.w,15),intermediate:this.target(this.w,this.sh)}:this);
  }
  const key=profiles.map(p=>p.sy).join();
  if(key!==this.rowKey){
   const data=new Float32Array(this.h*22*4),dy=this.sh/this.h;
   for(let y=0;y<this.h;y++)for(let i=0;i<11;i++){
    const j=Math.floor((y+.5)*dy)+i-5,offset=(y*11+i)*8;
    if(j<0||j>=this.sh)continue;
    const a=y*dy-j-.5;
    profiles.forEach(({sy},n)=>data[offset+n]=(cdf((a+dy)/sy)-cdf(a/sy))/dy);
    data[offset+5]=j;
   }
   this.upload(this.rows,22,this.h,data);
   this.rowKey=key;
  }
  this.banks.forEach((bank,n)=>{
   const source=input(n);
   this.ensureWeights(profiles[n],bank);
   g.useProgram(this.cp);
   g.activeTexture(g.TEXTURE1);
   g.bindTexture(g.TEXTURE_2D,bank.weights);
   g.uniform1i(g.getUniformLocation(this.cp,'weightsTex'),1);
   this.pass(this.cp,source,bank.intermediate,profiles[n],3);
  });
  g.useProgram(this.sum);
  g.bindFramebuffer(g.FRAMEBUFFER,this.output.f);
  g.viewport(0,0,this.w,this.h);
  [...this.banks.map(b=>b.intermediate.t),this.rows].forEach((t,n)=>{
   g.activeTexture(g.TEXTURE0+n);
   g.bindTexture(g.TEXTURE_2D,t);
   g.uniform1i(g.getUniformLocation(this.sum,n===5?'rows':'b'+n),n);
  });
  g.uniform1f(g.getUniformLocation(this.sum,'gain'),gain);
  g.drawArrays(g.TRIANGLES,0,3);
  g.activeTexture(g.TEXTURE0);
 }
 render(p,quality){if(quality===3){this.ensureWeights(p);const g=this.gl;g.useProgram(this.cp);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.weights);g.uniform1i(g.getUniformLocation(this.cp,'weightsTex'),1);this.pass(this.cp,this.source,this.intermediate,p,quality);}else this.pass(this.hp,this.source,this.intermediate,p,quality);this.pass(this.vp,this.intermediate.t,this.output,p,quality);}
 read(){const g=this.gl,data=new Float32Array(this.w*this.h*4);g.bindFramebuffer(g.FRAMEBUFFER,this.output.f);g.readPixels(0,0,this.w,this.h,g.RGBA,g.FLOAT,data);if(g.getError()!==g.NO_ERROR)throw Error('GPU readback failed.');return data;}
 display(view,split,exposure){const g=this.gl,p=this.dp;g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,this.w,this.h);g.useProgram(p);g.uniform2f(g.getUniformLocation(p,'size'),this.w,this.h);g.uniform1f(g.getUniformLocation(p,'wipe'),split);g.uniform1f(g.getUniformLocation(p,'exposure'),exposure);g.uniform1i(g.getUniformLocation(p,'viewMode'),view);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,(this.reference??this.output).t);g.uniform1i(g.getUniformLocation(p,'referenceTex'),0);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.output.t);g.uniform1i(g.getUniformLocation(p,'fastTex'),1);g.drawArrays(g.TRIANGLES,0,3);g.activeTexture(g.TEXTURE0);}
 dispose(){
  const g=this.gl;
  this.releaseTargets();
  g.deleteTexture(this.source);
  for(const p of [this.hp,this.vp,this.cp,this.dp])g.deleteProgram(p);
  g.deleteVertexArray(this.vao);
 }
 async benchmark(p,quality){const g=this.gl,e=this.timer;for(let i=0;i<3;i++)this.render(p,quality);g.finish();const submission=[],gpu=[];
 for(let i=0;i<12;i++){
  const q=e?g.createQuery():null;if(q)g.beginQuery(e.TIME_ELAPSED_EXT,q);const t=performance.now();this.render(p,quality);submission.push(performance.now()-t);if(q)g.endQuery(e.TIME_ELAPSED_EXT);g.flush();
  if(q){let ready=false;for(let j=0;j<120;j++){if(g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE)){ready=true;break;}await new Promise(r=>setTimeout(r,16));}if(ready&&!g.getParameter(e.GPU_DISJOINT_EXT))gpu.push(g.getQueryParameter(q,g.QUERY_RESULT)/1e6);g.deleteQuery(q);}
  await new Promise(r=>setTimeout(r,0));
 }
 const stats=a=>{a.sort((x,y)=>x-y);return a.length?{median:a[Math.floor(a.length/2)],p95:a[Math.min(a.length-1,Math.ceil(a.length*.95)-1)],samples:a.length}:null;};return {gpuMs:stats(gpu),cpuSubmissionMs:stats(submission),includes:'Two render passes; excludes source upload, reference, comparison, display and readback. CPU submission timing covers JavaScript draw submission only; it does not measure GPU completion.'};
 }
}
