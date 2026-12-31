import {createEffects} from '../index.mjs';
import {ColorRenderer} from '../internal/color/gpu.mjs';
import {checkManifest,project} from './model.mjs';
import {DOWN,BLUR,LINEAR_SAMPLE} from '../internal/color/optics.mjs';
// Four bilinear taps exactly cover 4×4 at the reference size. For larger
// terminal rasters sample the whole footprint on a denser grid.
const boxShader=linear=>`#version 300 es
precision highp float;
uniform highp sampler2D inputTex;
uniform vec2 targetSize;
out vec4 color;
${linear?'':LINEAR_SAMPLE}
vec3 tap(vec2 p){
 vec2 uv=p/targetSize;
 return ${linear?'texture(inputTex,uv).rgb':'linearSample(inputTex,uv)'};
}
void main(){
 vec2 span=vec2(textureSize(inputTex,0))/targetSize;
 vec2 p=gl_FragCoord.xy;
 if(max(span.x,span.y)>4.){
   vec3 sum=vec3(0);
   for(int y=0;y<4;y++)for(int x=0;x<4;x++)
     sum+=tap(p+(vec2(x,y)-1.5)*.25);
   color=vec4(sum*.0625,1);
 }else{
   color=vec4(.25*(tap(p-.25)+tap(p+.25)+tap(p+vec2(-.25,.25))+tap(p+vec2(.25,-.25))),1);
 }
}`;
const meansShader=side=>`#version 300 es
precision highp float;uniform sampler2D source;out vec4 color;
void main(){ivec2 p=ivec2(gl_FragCoord.xy)*${side};vec3 v=vec3(0);for(int y=0;y<${side};y++)for(int x=0;x<${side};x++)v+=texelFetch(source,p+ivec2(x,y),0).rgb;color=vec4(v/${side*side}.,1);}`;
// Sum the twelve linear-light responses on their own grid. Bilinear
// interpolation commutes with the weighted sum and the wear mix.
const SPILL=`#version 300 es
precision highp float;precision highp sampler2DArray;
uniform sampler2DArray basis,wornBasis;
uniform highp sampler2D means;
uniform float wear;
out vec4 color;
void main(){
 vec3 spill=vec3(0);
 for(int i=0;i<12;i++){
   ivec3 cell=ivec3(ivec2(gl_FragCoord.xy),i);
   vec3 response=texelFetch(basis,cell,0).rgb;
   if(wear>0.)response=mix(response,texelFetch(wornBasis,cell,0).rgb,wear);
   spill+=response*texelFetch(means,ivec2(i%4,2-i/4),0).rgb;
 }
 color=vec4(spill,1);
}`;
// Adjacent samples avoid the four interleaved grids of a stride-two
// blur. Radius is the desired standard deviation in full raster pixels.
const glowShader=pad=>`#version 300 es
precision highp float;
uniform highp sampler2D source;
uniform ivec2 direction;
uniform float weights[8];
out vec4 color;
void main(){
 const int pad=${pad};
 ivec2 p=ivec2(gl_FragCoord.xy)-direction*pad,s=textureSize(source,0);
 vec3 v=vec3(0);
 for(int i=-7;i<=7;i++){
   ivec2 q=p+direction*i,t=clamp(q,ivec2(0),s-1);
   if(pad==0||q==t)v+=weights[abs(i)]*texelFetch(source,t,0).rgb;
 }
 color=vec4(v,1);
}`;
export function haloWeights(radius){
 const a=Array.from({length:8},(_,i)=>Math.exp(-.5*(i*4/radius)**2));
 const sum=2*a.reduce((u,v)=>u+v)-a[0];
 return Float32Array.from(a,x=>x/sum);
}
export const COMPOSITE=`#version 300 es
precision highp float;precision highp sampler2DArray;
uniform highp sampler2D source,halo,spillTex,roomTex,wornRoomTex,maskTex,means;uniform sampler2DArray basis,wornBasis;
uniform bool displayOnly,underscan;
uniform float wear,backgroundFalloff,bloom,patina,falloff;uniform vec2 lamp;uniform vec3 led;uniform vec3 background,knobInk;uniform vec4 readingRect;uniform bool readingPlane;uniform vec2 size,viewSize,tubeSize,framing;uniform vec3 tubeCenter;uniform float distanceToCamera,radius,room,bounce,glass,exposure;uniform bool power,lightingOnly,transparent;uniform int knobCount;uniform vec3 knobs[8];uniform float knobValues[8];out vec4 color;
vec3 encode(vec3 v){v=clamp(v,0.,1.);return mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(vec3(.0031308),v));}
${LINEAR_SAMPLE}
vec3 sampleSource(vec2 uv){
 if(readingPlane&&(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))))return vec3(0);
 #ifdef FLOAT_LINEAR
 return texture(source,uv).rgb;
 #else
 return linearSample(source,uv);
 #endif
}
vec2 screenUV(vec2 uv){if(readingPlane)return (uv-readingRect.xy)/readingRect.zw;float D=distanceToCamera,R=radius;vec3 ray=vec3((uv.x-.5)*viewSize.x,(.5-uv.y)*viewSize.y+framing.y-framing.x,-D),o=vec3(0,framing.x,D)-tubeCenter+vec3(0,0,R);float a=dot(ray,ray),b=2.*dot(o,ray),c=dot(o,o)-R*R,disc=max(0.,b*b-4.*a*c),t=2.*c/(-b+sqrt(disc));vec2 hit=(t*ray.xy+o.xy)/tubeSize;return vec2(hit.x+.5,.5-hit.y);}
// Average the same four bilinear taps along each projected axis. Each
// footprint covers at most three adjacent texels. Merge the left two
// weights into one hardware-linear sample. The tensor product needs four
// reads. Neglect the tiny cross-axis shear within a single output pixel.
vec3 filteredEmission(vec2 uv,vec2 st,vec2 stepUV){
 #ifdef NATIVE_SPILL
 vec2 n=vec2(textureSize(source,0)),q=st*n-.5,c=floor(q+.5),d=q-c;
 vec2 span=stepUV*n,tail=.25*(max(.125*span-abs(d),0.)+max(.375*span-abs(d),0.));
 vec2 left=tail+max(-d,0.),right=tail+max(d,0.);
 vec2 a=(c+.5-left/(1.-right))/n,b=(c+1.5)/n;
 return mix(mix(sampleSource(a),sampleSource(vec2(b.x,a.y)),right.x),
            mix(sampleSource(vec2(a.x,b.y)),sampleSource(b),right.x),right.y);
 #else
 vec3 v=vec3(0);
 for(int y=0;y<4;y++)for(int x=0;x<4;x++)v+=sampleSource(screenUV(uv+(vec2(x,y)/4.-.375)/size))/16.;
 return v;
 #endif
}
// OPTICAL_RECONSTRUCTION
#ifdef OPTICAL
uniform vec2 haloScale;
#endif
// Fixed to the material, independent of the displayed image or animation clock.
float fleck(vec2 p){
 vec3 a=fract(vec3(floor(p).xyx)*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
void main(){vec2 uv=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size;
 #ifdef OPTICAL
 uv=crop.xy+uv*crop.zw;
 #endif
 vec2 st=screenUV(uv),stepUV=abs(vec2(dFdx(st.x),dFdy(st.y)));
 if(displayOnly){
  vec2 raster=uv;
  #ifdef OPTICAL
  vec3 v=traceLight(uv,crop.zw/size,raster);
  #else
  vec3 v=sampleSource(uv);
  #endif
  if(bloom>0.)v+=bloom*linearSample(halo,raster);
  vec2 q=uv*2.-1.;
  color=vec4(encode(v*exposure*.96*(1.-falloff*.24*dot(q,q))),1);
  return;
 }
 vec4 base=texture(roomTex,uv);if(wear>0.)base.rgb=mix(base.rgb,texture(wornRoomTex,uv).rgb,wear);float mask=texture(maskTex,uv).r;if(patina>0.&&mask<1.){
  vec2 p=uv*size;
  float grain=fleck(p)-.5;
  float age=patina*(1.-mask);
  float smudge=.5+.25*sin(p.x*.027+p.y*.043)+.25*sin(p.y*.079-p.x*.035);
  base.rgb*=1.+age*(vec3(.085,-.055,-.29)*(.7+.6*smudge)+grain*.23);
  base.rgb*=1.-age*.36*step(.997,fleck(p*.65));
 }
 vec3 light=base.rgb*room*mix(1.,glass,mask),spill=vec3(0);
 #ifdef NATIVE_SPILL
 if(power&&bounce>0.)spill=texture(spillTex,uv).rgb;
 #else
 if(power&&bounce>0.)for(int i=0;i<12;i++){vec3 response=texture(basis,vec3(uv,float(i))).rgb;if(wear>0.)response=mix(response,texture(wornBasis,vec3(uv,float(i))).rgb,wear);spill+=response*texelFetch(means,ivec2(i%4,2-i/4),0).rgb;}
 #endif
 if(power){light+=spill*bounce;if(!lightingOnly&&mask>0.){
   vec2 raster=st;
   #ifdef OPTICAL
   vec3 v=traceLight(st,stepUV,raster);
   raster=.5+(raster-.5)*haloScale;
   #else
   vec3 v=filteredEmission(uv,st,stepUV);
   #endif
   vec2 q=st*2.-1.;
   #ifdef FAST_BOX
   if(bloom>0.)v+=bloom*texture(halo,raster).rgb;
   #else
   if(bloom>0.)v+=bloom*linearSample(halo,raster);
   #endif
   if(underscan){
     // Signed distance to the scanned rectangle, in millimetres. Keep the
     // glass reflection visible even where the beam is blanked. A little
     // scattered light extends beyond the soft edge of the electron spot.
     vec2 d=(abs(st-.5)-.5)*tubeSize+1.65;
     float edge=length(max(d,0.))+min(max(d.x,d.y),0.)-1.65;
     float coverage=1.-smoothstep(-.46,.46,edge);
     float scatter=.027*exp(-abs(edge)*1.32);
     v*=mix(scatter,1.-scatter,coverage)*(1.-.061*dot(q,q));
   }
   light+=v*mask*.96*(1.-falloff*.24*dot(q,q));
  }
  if(lamp.x>0.&&!lightingOnly){
   vec2 p=(uv-lamp)*size;
   float d=dot(p,p);
   light+=led*(.95*exp(-d/9.)+.085*exp(-d/110.));
  }}
 if(lightingOnly)light=power?spill*bounce:vec3(0);
 // Rotationally symmetric baked knobs retain dynamic painted indicators.
 for(int i=0;i<8;i++){if(i>=knobCount)break;vec2 p=(uv-knobs[i].xy)*size;float reach=knobs[i].z*.81+1.6;if(dot(p,p)>reach*reach)continue;float a=mix(-2.4,2.4,knobValues[i]);vec2 dir=vec2(sin(a),-cos(a)),start=dir*knobs[i].z*.44,end=dir*knobs[i].z*.81,v=end-start;float t=clamp(dot(p-start,v)/dot(v,v),0.,1.),d=length(p-start-t*v);light=mix(light,knobInk*room,(1.-smoothstep(.8,1.6,d))*(lightingOnly?0.:1.));}
 light*=exposure;vec3 bg=background*(1.-backgroundFalloff*length(uv-.5));color=transparent?vec4(encode(light)*base.a,base.a):vec4(encode(mix(bg,light,base.a)),1);
}`;
// Decode once on upload. Some sRGB texture hardware quantizes low radiance
// before filtering; half-float linear textures preserve faint summed responses.
const linearByte=Float32Array.from({length:256},(_,i)=>{
 const v=i/255;
 return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
});
function linearImage(img){
 const canvas=document.createElement('canvas');
 canvas.width=img.width;canvas.height=img.height;
 const ctx=canvas.getContext('2d',{colorSpace:'srgb',willReadFrequently:true});
 ctx.drawImage(img,0,0);
 const bytes=ctx.getImageData(0,0,img.width,img.height).data,out=new Float32Array(bytes.length);
 for(let i=0;i<bytes.length;i++)out[i]=i%4===3?bytes[i]/255:linearByte[bytes[i]];
 return out;
}
export class CabinetRenderer {
 constructor(canvas,sw=320,sh=200,{gpu,transparent=false,compact=false,optics=null}={}){this.color=gpu?null:new ColorRenderer(canvas,sw,sh,960,720,transparent);this.gpu=gpu??this.color.gpu;const s=this.gpu;this.canvas=canvas;canvas.width=1200;canvas.height=1080;
  this.compact=compact;
  this.locations=new WeakMap();
  this.meansProgram=s.program(meansShader(compact?15:60));const g=s.gl;
  if(g.getExtension('OES_texture_float_linear')){
   this.linear=g.createSampler();
   for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.samplerParameteri(this.linear,k,g.LINEAR);
   for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.samplerParameteri(this.linear,k,g.CLAMP_TO_EDGE);
  }
  this.fastBox=compact&&!!this.linear;
  // DOWN assumes a 960 × 720 source. Terminal signals have variable sizes
  // even when floating-point filtering must be done in the shader.
  this.down=s.program(compact?boxShader(this.fastBox):DOWN);
  const flags=[this.fastBox?'#define FAST_BOX':'',this.linear?'#define FLOAT_LINEAR':'',compact?'#define NATIVE_SPILL':''].join('\n');
  this.optics=optics;
  const shader=optics?COMPOSITE.replace('// OPTICAL_RECONSTRUCTION','#define OPTICAL\n'+optics.shader):COMPOSITE;
  this.composite=s.program(shader.replace('#version 300 es','#version 300 es\n'+flags));
  if(compact){
   this.spillProgram=s.program(SPILL);
   this.tiles=s.target(60,45);
   this.spill=s.target(1,1);
  }
  this.small=s.target(240,180);this.means=s.target(4,3);this.cache=new Map();this.serial=0;}
 location(pr,name){
  let map=this.locations.get(pr);
  if(!map){map=new Map();this.locations.set(pr,map);}
  if(!map.has(name))map.set(name,this.gpu.gl.getUniformLocation(pr,name));
  return map.get(name);
 }
 bind(pr,name,t,unit,target){const g=this.gpu.gl;g.activeTexture(g.TEXTURE0+unit);g.bindTexture(target??g.TEXTURE_2D,t);g.uniform1i(this.location(pr,name),unit);}
 pass(pr,src,target){
  const g=this.gpu.gl;g.useProgram(pr);
  if(pr===this.down&&this.compact)g.uniform2f(this.location(pr,'targetSize'),target.w,target.h);
  this.bind(pr,pr===this.down||pr===this.blur?'inputTex':'source',src,0);
  g.bindFramebuffer(g.FRAMEBUFFER,target.f);g.viewport(0,0,target.w,target.h);g.drawArrays(g.TRIANGLES,0,3);
 }
 texture(img){const g=this.gpu.gl,t=g.createTexture();g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,t);g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,img.width,img.height,0,g.RGBA,g.FLOAT,linearImage(img));return t;}
 async load(id){const serial=++this.serial;if(this.cache.has(id)){this.asset=this.cache.get(id);[this.canvas.width,this.canvas.height]=this.asset.manifest.bake.output;return this.asset.manifest;}const root=new URL('assets/'+id+'/',import.meta.url),version=new URL(import.meta.url).search,res=await fetch(new URL('manifest.json'+version,root));if(!res.ok)throw Error('Cabinet manifest unavailable.');const manifest=checkManifest(await res.json()),names=['room.png','screen-mask.png',...Array.from({length:12},(_,i)=>'basis-'+String(i).padStart(2,'0')+'.png')];if(manifest.wear)names.push('worn-room.png',...Array.from({length:12},(_,i)=>'worn-basis-'+String(i).padStart(2,'0')+'.png'));const imgs=await Promise.all(names.map(async name=>{const img=new Image();img.src=new URL(name+version,root);await img.decode();return img;}));if(serial!==this.serial)return null;
 const [bw,bh]=manifest.bake.basisSize;
 const room=this.texture(imgs[0]),mask=this.texture(imgs[1]),basis=this.basisTexture(imgs.slice(2,14),bw,bh);
 const wornRoom=manifest.wear?this.texture(imgs[14]):null,wornBasis=manifest.wear?this.basisTexture(imgs.slice(15),bw,bh):null;
 this.asset={manifest,room,mask,basis,wornRoom,wornBasis};this.cache.set(id,this.asset);[this.canvas.width,this.canvas.height]=manifest.bake.output;return manifest;
 }
 basisTexture(images,w,h){const g=this.gpu.gl,t=g.createTexture();g.bindTexture(g.TEXTURE_2D_ARRAY,t);g.texParameteri(g.TEXTURE_2D_ARRAY,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D_ARRAY,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D_ARRAY,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D_ARRAY,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.texImage3D(g.TEXTURE_2D_ARRAY,0,g.RGBA16F,w,h,12,0,g.RGBA,g.FLOAT,null);images.forEach((img,i)=>g.texSubImage3D(g.TEXTURE_2D_ARRAY,0,0,0,i,w,h,1,g.RGBA,g.FLOAT,linearImage(img)));return t;}

 renderEncoded(texture,p){if(p.effects){this.effects??=createEffects(this.gpu.gl);texture=this.effects.render(texture,this.gpu.sw,this.gpu.sh,p.time??0,p.effects,'signal');}this.color.renderEncoded(texture,p);this.finish(p);}
 render(src,p){this.color.render(src,p);this.finish(p);}
 // Experimental external emission: non-compact renderers accept a caller-owned
 // 960 × 720 linear-light texture from the same GL context. Apply surface
 // effects beforehand and omit p.effects; keep the texture alive through draw.
 finish(p,emission=this.gpu.output.t,time=p.time??0){
  this.emission=emission;
  if(p.effects){
   this.effects??=createEffects(this.gpu.gl);
   this.emission=this.effects.render(emission,this.gpu.w,this.gpu.h,time,p.effects,'surface');
  }
  if(this.fastBox)this.gpu.gl.bindSampler(0,this.linear);
  this.pass(this.down,this.emission,this.small);
  if(this.tiles&&!p.flat)this.pass(this.down,this.small.t,this.tiles);
  if(this.fastBox)this.gpu.gl.bindSampler(0,null);
  if(!p.flat)this.pass(this.meansProgram,(this.tiles??this.small).t,this.means);
 }
 // Reuse the housing downsample. Blur in linear light before projection.
 bloomTexture(radius,margin){
  const s=this.gpu,g=s.gl;
  // Seven taps of scatter plus one black texel on either side prevent
  // clamp-to-edge from painting the last bright column across the margin.
  const pad=margin&&radius?8:0;
  const buffers=pad?(this.padded??={}):this;
  const pr=radius?(buffers.glow??=s.program(glowShader(pad))):(this.blur??=s.program(BLUR));
  const horizontal=buffers.horizontal??=s.target(this.small.w+2*pad,this.small.h);
  const halo=buffers.halo??=s.target(horizontal.w,this.small.h+2*pad);
  g.useProgram(pr);
  if(radius&&buffers.radius!==radius){
   g.uniform1fv(this.location(pr,'weights[0]'),haloWeights(radius));
   buffers.radius=radius;
  }
  const direction=this.location(pr,'direction');
  g.uniform2i(direction,1,0);
  this.pass(pr,this.small.t,horizontal);
  g.uniform2i(direction,0,1);
  this.pass(pr,horizontal.t,halo);
  return halo;
 }
 combineSpill(a,wear){
  const g=this.gpu.gl,pr=this.spillProgram,target=this.spill;
  const [w,h]=a.manifest.bake.basisSize;
  if(target.w!==w||target.h!==h){
   target.w=w;target.h=h;
   g.activeTexture(g.TEXTURE0);
   g.bindTexture(g.TEXTURE_2D,target.t);
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,w,h,0,g.RGBA,g.HALF_FLOAT,null);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  }
  g.useProgram(pr);
  this.bind(pr,'basis',a.basis,3,g.TEXTURE_2D_ARRAY);
  this.bind(pr,'wornBasis',a.wornBasis??a.basis,6,g.TEXTURE_2D_ARRAY);
  this.bind(pr,'means',this.means.t,4);
  g.uniform1f(this.location(pr,'wear'),wear);
  g.bindFramebuffer(g.FRAMEBUFFER,target.f);g.viewport(0,0,w,h);g.drawArrays(g.TRIANGLES,0,3);
 }
 setControls(p,bloom,wear){
  const g=this.gpu.gl,pr=this.composite,a=this.asset,m=a.manifest;
  g.uniform1i(this.location(pr,'transparent'),!!p.transparent);
  g.uniform1i(this.location(pr,'displayOnly'),!!p.flat);
  this.optics?.set(this,pr,p);
  g.uniform1f(this.location(pr,'bloom'),bloom);
  g.uniform1f(this.location(pr,'patina'),a.wornRoom?0:p.wear??0);
  g.uniform1f(this.location(pr,'falloff'),p.falloff??0);
  g.uniform3fv(this.location(pr,'led'),m.id==='aster-73'?[1,.37,.036]:[.23,1,.055]);
  const lamp={'aster-73':[158,-86,4],'commodore-1702':[65,-112,1],'ibm-5153':[144,14,-.1]}[m.id];
  g.uniform2fv(this.location(pr,'lamp'),p.indicators&&lamp?project(lamp,m.camera):[0,0]);
  g.uniform1f(this.location(pr,'wear'),wear);
  g.uniform1f(this.location(pr,'backgroundFalloff'),p.backgroundFalloff??.28);
  g.uniform3fv(this.location(pr,'background'),p.background??[.009,.013,.018]);
  g.uniform3fv(this.location(pr,'knobInk'),m.id==='aster-73'?[.025,.022,.018]:[.4,.4,.4]);
  g.uniform1i(this.location(pr,'readingPlane'),!!p.readingRect);
  g.uniform4fv(this.location(pr,'readingRect'),p.readingRect??[0,0,1,1]);
  g.uniform2f(this.location(pr,'size'),this.canvas.width,this.canvas.height);
  g.uniform2f(this.location(pr,'framing'),m.camera.eyeY??0,m.camera.aimY??0);
  g.uniform2f(this.location(pr,'viewSize'),m.camera.viewWidth,m.camera.viewHeight);
  g.uniform2fv(this.location(pr,'tubeSize'),m.tube.rasterSize??m.tube.size);
  g.uniform1i(this.location(pr,'underscan'),!!m.tube.rasterSize&&!p.readingRect);
  g.uniform3fv(this.location(pr,'tubeCenter'),m.tube.center);
  g.uniform1f(this.location(pr,'distanceToCamera'),m.camera.distance);
  g.uniform1f(this.location(pr,'radius'),m.tube.radius);
  g.uniform1f(this.location(pr,'exposure'),p.exposure??1);
  for(const k of ['room','bounce','glass'])g.uniform1f(this.location(pr,k),p[k]);
  for(const k of ['power','lightingOnly'])g.uniform1i(this.location(pr,k),+p[k]);
  const knobs=m.controls.filter(c=>c.type==='dial').slice(0,8);
  g.uniform1i(this.location(pr,'knobCount'),knobs.length);
  knobs.forEach((c,i)=>{
   const xy=project(c.center,m.camera),r=c.radius*m.camera.distance/(m.camera.distance-c.center[2])/m.camera.viewWidth*this.canvas.width;
   g.uniform3f(this.location(pr,'knobs['+i+']'),...xy,r);
   g.uniform1f(this.location(pr,'knobValues['+i+']'),p.knobValues?.[i]??.5);
  });
 }
 draw(p){
  if(!this.asset)return;
  const g=this.gpu.gl,pr=this.composite,a=this.asset;
  const bloom=p.power&&!p.lightingOnly?p.bloom??0:0;
  const halo=bloom?this.bloomTexture(p.radius,this.optics&&!p.flat&&p.video.span<1):this.small;
  const wear=a.wornRoom?Math.max(0,Math.min(1,p.wear??0)):0;
  if(this.compact&&p.power&&p.bounce>0&&!p.flat)this.combineSpill(a,wear);
  g.useProgram(pr);
  if(this.compact)this.bind(pr,'spillTex',this.spill.t,3);
  this.bind(pr,'halo',halo.t,7);
  this.bind(pr,'source',this.emission??this.gpu.output.t,0);this.bind(pr,'roomTex',a.room,1);this.bind(pr,'maskTex',a.mask,2);
  if(!this.compact){
   this.bind(pr,'basis',a.basis,3,g.TEXTURE_2D_ARRAY);
   this.bind(pr,'means',this.means.t,4);
   this.bind(pr,'wornBasis',a.wornBasis??a.basis,6,g.TEXTURE_2D_ARRAY);
  }
  this.bind(pr,'wornRoomTex',a.wornRoom??a.room,5);
  if(!this.compact||!Object.isFrozen(p)||this.controls!==p||this.front!==a){
   this.controls=p;this.front=a;
   if(this.optics)g.uniform2f(this.location(pr,'haloScale'),this.small.w/halo.w,this.small.h/halo.h);
   this.setControls(p,bloom,wear);
  }
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,this.canvas.width,this.canvas.height);
  if(this.linear)g.bindSampler(0,this.linear);
  if(this.fastBox)g.bindSampler(7,this.linear);
  g.drawArrays(g.TRIANGLES,0,3);
  if(this.linear)g.bindSampler(0,null);
  if(this.fastBox)g.bindSampler(7,null);
  g.activeTexture(g.TEXTURE0);
 }
 dispose(){
  this.effects?.dispose();
  const g=this.gpu.gl;
  if(this.linear)g.deleteSampler(this.linear);
  for(const a of this.cache.values())for(const k of ['room','mask','basis','wornRoom','wornBasis'])if(a[k])g.deleteTexture(a[k]);
  for(const p of [this.down,this.meansProgram,this.composite,this.blur,this.glow,this.padded?.glow,this.spillProgram])if(p)g.deleteProgram(p);
  this.color?.dispose();
 }
}
