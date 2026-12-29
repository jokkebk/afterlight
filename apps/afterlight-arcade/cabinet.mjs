import {createEffects} from '../../lib/crt/index.mjs';
import {CabinetRenderer} from '../../lib/crt/cabinets/gpu.mjs';
import {project,screenUV} from '../../lib/crt/cabinets/model.mjs';

export const SAFE_MARGIN=.04;
export const MONITORS=['commodore-1702','ibm-5153'];
const vertex=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
// The existing cabinet compositor receives the temporal renderer's linear light
// directly. No Canvas readback, sRGB round-trip or second beam reconstruction.
export class ArcadeCabinet {
  constructor(gl,canvas){
    this.gl=gl;this.canvas=canvas;this.targets=[];this.vao=gl.createVertexArray();
    const gpu={gl,program:fragment=>{
      const p=gl.createProgram();for(const [type,source]of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);gl.deleteShader(s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
    },target:(w,h)=>{
      const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Cabinet framebuffer unavailable');const target={t,f,w,h};this.targets.push(target);return target;
    }};
    this.renderer=new CabinetRenderer(canvas,384,256,{gpu});
    this.effects=createEffects(gl);this.tintTarget=gpu.target(960,720);
    this.tintProgram=gpu.program(`#version 300 es
precision highp float;uniform sampler2D source;uniform vec3 tint;out vec4 color;
void main(){vec3 rgb=texelFetch(source,ivec2(gl_FragCoord.xy),0).rgb;float luminance=dot(rgb,vec3(.2126,.7152,.0722));color=vec4(luminance*tint,1);}`);
  }
  async load(id){return this.renderer.load(id);}
  draw(frame,{room=.72,glass=.16,detail=2,texture=.2,roll=.2,speed=.12,motion=true,time=0,phosphor="rgb"}={}){
    // Retain the cabinet's validated 960 × 720 → 240 × 180 → 4 × 3 means path.
    if(frame.width!==960||frame.height!==720)throw Error('Cabinet emission must be 960 × 720');
    const r=this.renderer,g=this.gl;if(!r.asset)return;
    g.bindVertexArray(this.vao);
    const size=r.asset.manifest.bake.output,scale=detail===3?1:.75;
    const w=Math.round(size[0]*scale),h=Math.round(size[1]*scale);if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    let emission=frame.texture;
    if(phosphor!=='rgb'){
      g.useProgram(this.tintProgram);g.uniform3fv(g.getUniformLocation(this.tintProgram,'tint'),phosphor==='green'?[.28,1,.4]:phosphor==='amber'?[1,.48,.1]:[.85,.95,1]);
      r.pass(this.tintProgram,emission,this.tintTarget);emission=this.tintTarget.t;
    }
    r.emission=this.effects.render(emission,960,720,time,{texture,band:motion?roll:0,speed,width:.3,grain:0,weave:0},'surface');r.pass(r.down,r.emission,r.small);r.pass(r.meansProgram,r.small.t,r.means);
    r.draw({room,bounce:1.8,glass,exposure:frame.exposure,power:true,background:[.00182,.00243,.00212],backgroundFalloff:0});
  }
  dispose(){this.effects.dispose();this.gl.deleteProgram(this.tintProgram);++this.renderer.serial;this.renderer.dispose();for(const {t,f}of this.targets){this.gl.deleteTexture(t);this.gl.deleteFramebuffer(f);}this.gl.deleteVertexArray(this.vao);}
}
export function surfacePoint(u,v,manifest){
  const t=manifest.tube,x=(u-.5)*t.size[0],y=(.5-v)*t.size[1],z=t.center[2]-t.radius+Math.sqrt(t.radius*t.radius-x*x-y*y);
  return project([x+t.center[0],y+t.center[1],z],manifest.camera);
}
export function surfaceBounds(rect,manifest,inset=SAFE_MARGIN){
  const corners=[[rect.x,rect.y],[rect.x+rect.width,rect.y],[rect.x,rect.y+rect.height],[rect.x+rect.width,rect.y+rect.height]].map(([x,y])=>surfacePoint(inset+x/384*(1-2*inset),inset+y/256*(1-2*inset),manifest));
  const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);return {left:Math.min(...xs),top:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)};
}
export function sourcePoint(u,v,manifest){const point=screenUV(u,v,manifest);return point?.map(n=>(n-SAFE_MARGIN)/(1-2*SAFE_MARGIN));}
