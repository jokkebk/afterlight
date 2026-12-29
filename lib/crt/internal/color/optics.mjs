import {checkOptics,bare,resolveOptics} from './optics-model.mjs';
export const DOWN=`#version 300 es
precision highp float;
uniform sampler2D inputTex;out vec4 color;
void main(){ivec2 p=ivec2(gl_FragCoord.xy)*4,s=textureSize(inputTex,0);vec3 v=vec3(0);for(int y=0;y<4;y++)for(int x=0;x<4;x++)v+=texelFetch(inputTex,min(p+ivec2(x,y),s-1),0).rgb;color=vec4(v/16.,1);}`;
export const BLUR=`#version 300 es
precision highp float;
uniform sampler2D inputTex;uniform ivec2 direction;out vec4 color;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(inputTex,0);float k[9]=float[9](1.,8.,28.,56.,70.,56.,28.,8.,1.);vec3 v=vec3(0);for(int i=-4;i<=4;i++)v+=texelFetch(inputTex,clamp(p+direction*i*2,ivec2(0),s-1),0).rgb*k[i+4]/256.;color=vec4(v,1);}`;
export const LINEAR_SAMPLE=`vec3 linearSample(highp sampler2D tex,vec2 uv){ivec2 s=textureSize(tex,0);vec2 q=clamp(uv*vec2(s)-.5,vec2(0),vec2(s-1));ivec2 a=ivec2(floor(q)),b=min(a+1,s-1);vec2 t=fract(q);return mix(mix(texelFetch(tex,a,0).rgb,texelFetch(tex,ivec2(b.x,a.y),0).rgb,t.x),mix(texelFetch(tex,ivec2(a.x,b.y),0).rgb,texelFetch(tex,b,0).rgb,t.x),t.y);}`;
const SURFACE=`#version 300 es
precision highp float;
uniform sampler2D inputTex,blurTex,housingTex;
uniform vec2 size;
uniform float curvature,glass,scatter,bounce,roomBrightness,exposure;
uniform bool frame,bypass,cylindrical;
out vec4 color;
const float D=5.5,A=4./3.;
${LINEAR_SAMPLE}
float rounded(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
bool intersectTube(vec2 uv,out vec3 hit,out vec3 normal){vec2 p=(uv*2.-1.)*vec2(A,1)/(frame?vec2(.89,.84):vec2(1));if(curvature==0.){hit=vec3(p,0);normal=vec3(0,0,1);return true;}float R=2.8/curvature,a=p.x*p.x+(cylindrical?0.:p.y*p.y)+D*D,b=-2.*D*(D+R),c=D*D+2.*D*R,disc=b*b-4.*a*c;if(disc<0.)return false;float t=2.*c/(-b+sqrt(disc));hit=vec3(t*p,D*(1.-t));normal=normalize(vec3(hit.x,cylindrical?0.:hit.y,hit.z+R));return true;}
float panel(vec2 p,vec2 center,vec2 halfSize,float soft){vec2 t=1.-smoothstep(halfSize-soft,halfSize+soft,abs(p-center));return t.x*t.y;}
float room(vec3 hit,vec3 normal){vec3 V=normalize(vec3(0,0,D)-hit),r=reflect(-V,normal);if(r.z<=0.)return 0.;vec2 p=(hit+(3.-hit.z)/r.z*r).xy;return .7*panel(p,vec2(-2.2,-2.3),vec2(1.35,.35),.16)+.18*panel(p,vec2(3,-.4),vec2(.3,1.5),.22);}
vec3 shade(vec2 uv){vec2 p=uv*2.-1.;float outer=rounded(p,vec2(.994,.992),.035),opening=rounded(p,vec2(.915,.865),.085);if(frame&&outer>0.)return vec3(.003,.004,.005)*roomBrightness;
 vec3 hit,normal;bool found=intersectTube(uv,hit,normal);vec2 q=found?hit.xy/vec2(A,1):vec2(10),sourceUV=(q+1.)*.5;float d=rounded(q,vec2(1),.13);vec3 soft=linearSample(blurTex,sourceUV)*exposure;
 if(frame&&opening>=0.){float grain=.0007*sin(p.x*1371.)*sin(p.y*1193.),edge=1.-smoothstep(0.,.018,-outer),lip=1.-smoothstep(0.,.018,opening);float level=.038*(.94-.12*p.y)+grain+edge*.009*(-p.y-.25*p.x)-lip*.014;float transfer=.025*exp(-opening/.06)+.09*exp(-opening/.012);return level*vec3(1.02,1,.95)*roomBrightness+linearSample(housingTex,uv)*bounce*exposure*transfer;}
 if(!found||d>0.){if(!frame)return vec3(0);float depth=clamp(-opening/.065,0.,1.),light=.008*(.85+.4*p.y+.2*p.x)*(1.-.55*depth);return light*vec3(1.02,1,.95)*roomBrightness+linearSample(housingTex,uv)*bounce*exposure*.28;}
 vec3 light=linearSample(inputTex,sourceUV)*exposure,V=normalize(vec3(0,0,D)-hit);float cosine=clamp(dot(V,normal),0.,1.),fresnel=.04+.96*pow(1.-cosine,5.),visibility=1.;
 if(frame){vec3 L=vec3(-3,-4,5),crossing=hit+(.14-hit.z)/(L.z-hit.z)*(L-hit);vec2 projected=crossing.xy*D/(D-.14)/vec2(A,1)*vec2(.89,.84);visibility=1.-smoothstep(-.025,.035,rounded(projected,vec2(.915,.865),.085));}
 float specVisibility=1.;if(frame){vec3 r=reflect(-V,normal);if(r.z<=0.)specVisibility=0.;else{vec3 crossing=hit+(.14-hit.z)/r.z*r;vec2 projected=crossing.xy*D/(D-.14)/vec2(A,1)*vec2(.89,.84);specVisibility=1.-smoothstep(-.012,.012,rounded(projected,vec2(.915,.865),.085));}}
 float contact=frame?smoothstep(0.,.018,-d):1.,reflection=roomBrightness*glass*fresnel*(.28*(.65+.35*visibility)+.8*room(hit,normal)*specVisibility)*contact,transmission=1.-glass*.055;
 return mix(light,soft,scatter*.1)*transmission*mix(vec3(1),vec3(.975,.99,1),glass)+reflection*vec3(.9,.96,1);
}
void main(){if(bypass){color=vec4(texelFetch(inputTex,ivec2(gl_FragCoord.xy),0).rgb*exposure,1);return;}vec3 v=vec3(0);vec2 pixel=floor(gl_FragCoord.xy);for(int y=0;y<4;y++)for(int x=0;x<4;x++)v+=shade((pixel+(vec2(x,y)+.5)/4.)/size)/16.;color=vec4(v,1);}`;
const HOUSING=SURFACE.slice(0,SURFACE.indexOf('vec3 shade('))+`
void main(){vec2 uv=gl_FragCoord.xy/size,p=uv*2.-1.;vec3 hit,normal;bool found=intersectTube(uv,hit,normal);color=vec4(0,0,0,1);
 if(!frame||bounce==0.||rounded(p,vec2(.994,.992),.035)>0.||(found&&rounded(hit.xy/vec2(A,1),vec2(1),.13)<-.035))return;
 float weight=smoothstep(-.12,.12,abs(p.x)/.915-abs(p.y)/.865);vec3 N=normalize(vec3(-sign(p.x)*weight,-sign(p.y)*(1.-weight),.12)),receiver=vec3(p/vec2(.89,.84)*vec2(A,1)*(D-.08)/D,.08),sum=vec3(0);
 for(int y=0;y<8;y++)for(int x=0;x<12;x++){
  vec2 sourceUV=(vec2(x,y)+.5)/vec2(12,8),s=(2.*sourceUV-1.)*vec2(A,1);float R=curvature>0.?2.8/curvature:1.,z=curvature>0.?sqrt(R*R-s.x*s.x-(cylindrical?0.:s.y*s.y))-R:0.;
  vec3 n=curvature>0.?normalize(vec3(s.x,cylindrical?0.:s.y,z+R)):vec3(0,0,1),delta=receiver-vec3(s,z),dir=normalize(delta);
  float area=4.*A/96./max(n.z,.1),factor=max(dot(n,dir),0.)*max(-dot(N,dir),0.)*area/(3.141592653589793*(dot(delta,delta)+.025));sum+=linearSample(inputTex,sourceUV)*factor;
 }color=vec4(sum,1);
}`;
export class Optics {
 constructor(gpu){this.gpu=gpu;const s=gpu;this.down=s.program(DOWN);this.blur=s.program(BLUR);this.surface=s.program(SURFACE);this.housingProgram=s.program(HOUSING);const w=Math.ceil(s.w/4),h=Math.ceil(s.h/4);this.small=s.target(w,h);this.horizontal=s.target(w,h);this.soft=s.target(w,h);this.housing=s.target(w,h);this.output=s.target(s.w,s.h);}
 bind(pr,name,t,unit=0){const g=this.gpu.gl;g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t);g.uniform1i(g.getUniformLocation(pr,name),unit);}
 pass(pr,input,target){const g=this.gpu.gl;g.useProgram(pr);this.bind(pr,'inputTex',input);g.bindFramebuffer(g.FRAMEBUFFER,target.f);g.viewport(0,0,target.w,target.h);g.drawArrays(g.TRIANGLES,0,3);}
 render(input,p,exposure=1){checkOptics(p);p=resolveOptics(p);if(!Number.isFinite(exposure)||exposure<0)throw Error('Invalid exposure.');const s=this.gpu,g=s.gl;
 if(!bare(p)){this.pass(this.down,input,this.small);g.useProgram(this.blur);g.uniform2i(g.getUniformLocation(this.blur,'direction'),1,0);this.pass(this.blur,this.small.t,this.horizontal);g.uniform2i(g.getUniformLocation(this.blur,'direction'),0,1);this.pass(this.blur,this.horizontal.t,this.soft);}
 g.useProgram(this.housingProgram);for(const key of ['curvature','bounce'])g.uniform1f(g.getUniformLocation(this.housingProgram,key),p[key]);g.uniform1i(g.getUniformLocation(this.housingProgram,'frame'),+p.frame);g.uniform1i(g.getUniformLocation(this.housingProgram,'cylindrical'),+(p.shape==='cylinder'));g.uniform2f(g.getUniformLocation(this.housingProgram,'size'),this.housing.w,this.housing.h);this.pass(this.housingProgram,this.soft.t,this.housing);
 g.useProgram(this.surface);g.uniform1f(g.getUniformLocation(this.surface,'roomBrightness'),p.room);this.bind(this.surface,'housingTex',this.housing.t,2);for(const key of ['curvature','glass','scatter','bounce'])g.uniform1f(g.getUniformLocation(this.surface,key),p[key]);g.uniform1f(g.getUniformLocation(this.surface,'exposure'),exposure);g.uniform1i(g.getUniformLocation(this.surface,'frame'),+p.frame);g.uniform1i(g.getUniformLocation(this.surface,'cylindrical'),+(p.shape==='cylinder'));g.uniform1i(g.getUniformLocation(this.surface,'bypass'),+bare(p));g.uniform2f(g.getUniformLocation(this.surface,'size'),s.w,s.h);this.bind(this.surface,'blurTex',this.soft.t,1);this.pass(this.surface,input,this.output);g.activeTexture(g.TEXTURE0);
 }
 draw(){const s=this.gpu,raw=s.output;s.output=this.output;try{s.display(2,.5,1);}finally{s.output=raw;}}
 read(){const s=this.gpu,raw=s.output;s.output=this.output;try{return s.read();}finally{s.output=raw;}}
 dispose(){const g=this.gpu.gl;for(const p of [this.down,this.blur,this.surface,this.housingProgram])g.deleteProgram(p);/* targets are owned by GPU.dispose */}
}
