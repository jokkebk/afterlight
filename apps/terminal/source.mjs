import {Frame} from './frame.mjs';
import {TerminalBeam} from './beam.mjs';

const UNPACK=`#version 300 es
precision highp float;
uniform highp sampler2D source;
uniform bool paper;
out vec4 color;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 int bits=int(texelFetch(source,ivec2(p.x>>3,p.y),0).r*255.+.5);
 bool on=(bits&(128>>(p.x&7)))!=0;
 float level=paper ? (on ? .065 : .77) : (on ? .946 : .024);
 color=vec4(vec3(level),1.);
}`;

// Both the comparison loupe and the real terminal go through this path.
export class Source {
  constructor(renderer,monaco){
    this.r=renderer;
    this.beam=new TerminalBeam(renderer);
    this.monaco=monaco;
    const s=renderer.gpu,g=s.gl;
    this.unpack=s.program(UNPACK);
    this.texture=g.createTexture();
    g.bindTexture(g.TEXTURE_2D,this.texture);
    for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST);
  }
  setup(v,theme,prepared){
    const old=this.frame?.v,mono=this.frame?.mono;
    if(old&&old.model===v.model&&old.id===v.id&&old.cols===v.cols&&old.rows===v.rows&&old.graphics===v.graphics&&
        this.theme===theme.background&&(!prepared||prepared===this.frame))return false;
    this.theme=theme.background;
    this.frame=prepared??new Frame(v,this.monaco,theme);
    this.beam.params=null;
    if(old?.width===v.width&&old.height===v.height&&mono===this.frame.mono)return true;
    this.beam.resize(v.width,v.height);
    const s=this.r.gpu,g=s.gl;
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.texture);
    g.texImage2D(g.TEXTURE_2D,0,this.frame.mono?g.R8:g.RGBA8,this.frame.stride,v.height,0,
      this.frame.mono?g.RED:g.RGBA,g.UNSIGNED_BYTE,null);
    if(this.frame.mono){
      const target=this.target??=s.target(v.width,v.height);
      target.w=v.width;target.h=v.height;
      g.bindTexture(g.TEXTURE_2D,target.t);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,v.width,v.height,0,g.RGBA,g.UNSIGNED_BYTE,null);
    }
    return true;
  }
  upload([first,last]=[0,this.frame.v.height]){
    const r=this.r,g=r.gpu.gl,f=this.frame;
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D,this.texture);
    const stride=f.stride*(f.mono?1:4);
    if(f.mono)g.pixelStorei(g.UNPACK_ALIGNMENT,1);
    g.texSubImage2D(g.TEXTURE_2D,0,0,first,f.stride,last-first,f.mono?g.RED:g.RGBA,
      g.UNSIGNED_BYTE,f.bytes,first*stride);
    if(!f.mono)return;
    g.pixelStorei(g.UNPACK_ALIGNMENT,4);
    g.useProgram(this.unpack);
    g.uniform1i(r.location(this.unpack,'paper'),f.paper);
    g.enable(g.SCISSOR_TEST);g.scissor(0,first,f.v.width,last-first);
    r.pass(this.unpack,this.texture,this.target);
    g.disable(g.SCISSOR_TEST);
  }
  draw(p,...args){
    this.beam.render(this.frame.mono?this.target.t:this.texture,p.signal??p,...args);
    this.r.draw(p);
  }
  dispose(){
    const g=this.r.gpu.gl;
    this.beam.dispose();
    g.deleteTexture(this.texture);
    g.deleteProgram(this.unpack);
  }
}
