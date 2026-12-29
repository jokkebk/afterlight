import {matrix} from '../../lib/crt/cabinets/fonts/index.mjs';
import {bounds} from './video.mjs';

const names='black red green yellow blue magenta cyan white brightBlack brightRed brightGreen brightYellow brightBlue brightMagenta brightCyan brightWhite'.split(' ');
const ansi='2e3436 cc0000 4e9a06 c4a000 3465a4 75507b 06989a d3d7cf 555753 ef2929 8ae234 fce94f 729fcf ad7fa8 34e2e2 eeeeee'.split(' ');
const hex=s=>parseInt(s.slice(1,7),16);
function palette(theme){
  const rgb=ansi.map((s,i)=>hex(theme[names[i]]??'#'+s));
  const cube=[0,95,135,175,215,255];
  for(const r of cube)for(const g of cube)for(const b of cube)rgb.push(r*65536+g*256+b);
  for(let i=0;i<24;i++)rgb.push((8+10*i)*65793);
  return rgb;
}
const rgba=x=>0xff000000|(x>>16)|(x&65280)|((x&255)<<16);
const attr=(cell,fg,p,base)=>{
  if(fg?cell.isFgDefault():cell.isBgDefault())return base;
  const n=fg?cell.getFgColor():cell.getBgColor();
  if(fg?cell.isFgRGB():cell.isBgRGB())return n;
  return p[fg&&n<8&&cell.isBold()?n+8:n]??base;
};
// Fonts outside the character ROM, including wide and combined cells, get a
// cached local strike. Draw in isolation, never read terminal pixels from WebGL.
const cache=new Map();
function missing(text,width,height){
  const key=width+'/'+height+'/'+text;
  if(cache.has(key))return cache.get(key);
  const c=new OffscreenCanvas(width*3,height*3),ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.font=(height*2.7)+'px Menlo, monospace';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text,c.width/2,c.height/2,c.width);
  const bytes=ctx.getImageData(0,0,c.width,c.height).data;
  const rows=Array(height).fill(0);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    let alpha=0;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)alpha+=bytes[((3*y+i)*c.width+3*x+j)*4+3];
    if(alpha>580)rows[y]|=1<<(width-x-1);
  }
  if(cache.size>=1024)cache.clear();
  cache.set(key,rows);
  return rows;
}

// U+2500–257F in codepoint order. Arms run left, right, up, down.
// 0 absent, 1 light, 2 heavy, 3 double. Diagonals are drawn separately.
const arms=[
  '1100 2200 0011 0022 1100 2200 0011 0022', // ─━│┃┄┅┆┇
  '1100 2200 0011 0022 0101 0201 0102 0202', // ┈┉┊┋┌┍┎┏
  '1001 2001 1002 2002 0110 0210 0120 0220', // ┐┑┒┓└┕┖┗
  '1010 2010 1020 2020 0111 0211 0121 0112', // ┘┙┚┛├┝┞┟
  '0122 0221 0212 0222 1011 2011 1021 1012', // ┠┡┢┣┤┥┦┧
  '1022 2021 2012 2022 1101 2101 1201 2201', // ┨┩┪┫┬┭┮┯
  '1102 2102 1202 2202 1110 2110 1210 2210', // ┰┱┲┳┴┵┶┷
  '1120 2120 1220 2220 1111 2111 1211 2211', // ┸┹┺┻┼┽┾┿
  '1121 1112 1122 2121 1221 2112 1212 2221', // ╀╁╂╃╄╅╆╇
  '2212 2122 1222 2222 1100 2200 0011 0022', // ╈╉╊╋╌╍╎╏
  '3300 0033 0301 0103 0303 3001 1003 3003', // ═║╒╓╔╕╖╗
  '0310 0130 0330 3010 1030 3030 0311 0133', // ╘╙╚╛╜╝╞╟
  '0333 3011 1033 3033 3301 1103 3303 3310', // ╠╡╢╣╤╥╦╧
  '1130 3330 3311 1133 3333 0101 1001 1010', // ╨╩╪╫╬╭╮╯
  '0110 0000 0000 0000 1000 0010 0100 0001', // ╰╱╲╳╴╵╶╷
  '2000 0020 0200 0002 1200 0012 2100 0021'  // ╸╹╺╻╼╽╾╿
].join(' ').split(' ').map(s=>Array.from(s,Number));

// Draw one arm from the edge towards the centre. At a double corner the
// outer rail extends a dot past the centre and the inner rail stops short.
function arm(style,along,across,before,after){
  if(!style)return false;
  const cross=Math.max(before,after);
  if(style===3){
    if(Math.abs(across)!==1)return false;
    if(cross!==3)return along<=0;
    const inside=across<0?before:after;
    return along<=(inside?-1:1);
  }
  return (across===0||style===2&&across===1)&&along<=(cross===3?1:0);
}
function box(n,w,h){
  const mask=new Uint8Array(w*h),cx=(w-1)>>1,cy=(h-1)>>1;
  const [l,r,u,d]=w<3||h<3?arms[n].map(v=>Math.min(v,1)):arms[n];
  const dashes=n>=4&&n<=11?(n<8?3:4):n>=0x4c&&n<=0x4f?2:0;
  const length=l?w:h;
  const round=n>=0x6d&&n<=0x70&&w>=5&&h>=5;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=x-cx,dy=y-cy;
    if(n>=0x71&&n<=0x73){
      const offset=Math.abs(x*(h-1)-y*(w-1)),reverse=Math.abs((w-1-x)*(h-1)-y*(w-1));
      mask[y*w+x]=2*(n===0x71?reverse:n===0x72?offset:Math.min(offset,reverse))<=Math.max(w-1,h-1);
      continue;
    }
    if(dashes&&length>=dashes*2&&(l?x:y)*dashes%length>=length-dashes)continue;
    if(round&&!dx&&!dy)continue;
    mask[y*w+x]=arm(l,dx,dy,u,d)||arm(r,-dx,dy,u,d)||arm(u,dy,dx,l,r)||arm(d,-dy,dx,l,r)||
      dx===1&&dy===1&&(l===2||r===2)&&(u===2||d===2);
  }
  return mask;
}

// Block elements share exact cell boundaries, including the Mac's leading.
// Keep stipple phase locked to signal pixels across odd-width neighbours.
const quadrants=[4,8,1,13,9,7,11,2,6,14];
function block(n,w,h,left,top){
  const mask=new Uint8Array(w*h),midX=Math.round(w/2),midY=Math.round(h/2);
  if(n===0)return mask.fill(1,0,w*midY);
  if(n<=8)return mask.fill(1,w*Math.min(h-1,Math.round(h*(8-n)/8)));
  if(n===20)return mask.fill(1,0,w*Math.max(1,Math.round(h/8)));
  for(let y=0;y<h;y++){
    const start=y*w;
    if(n<16)mask.fill(1,start,start+Math.max(1,Math.round(w*(16-n)/8)));
    else if(n===16||n===21)mask.fill(1,start+Math.min(w-1,n===16?midX:Math.round(w*7/8)),start+w);
    else for(let x=0;x<w;x++){
      if(n<=19){
        const a=(left+x)&1,b=(top+y)&1;
        mask[start+x]=n===17?a&b:n===18?a===b:a===b||a;
      }else mask[start+x]=(quadrants[n-22]>>((x>=midX?1:0)+(y>=midY?2:0)))&1;
    }
  }
  return mask;
}

// Integrate each source dot over the destination pixel for fractional cells.
// Only an explicitly mismatched grid needs this softer, non-period path.
function coverage(rows,fw,w,h){
  const mask=new Float32Array(w*h),fh=rows.length;
  for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){
    if(!(rows[y]&(1<<(fw-1-x))))continue;
    const x0=x*w/fw,x1=(x+1)*w/fw,y0=y*h/fh,y1=(y+1)*h/fh;
    for(let j=Math.floor(y0);j<y1;j++)for(let i=Math.floor(x0);i<x1;i++)
      mask[j*w+i]+=(Math.min(x1,i+1)-Math.max(x0,i))*(Math.min(y1,j+1)-Math.max(y0,j));
  }
  return mask;
}
function blend(a,b,t){
  const f=Math.round(t*256),g=256-f;
  return 0xff000000|(((a&0xff00ff)*f+(b&0xff00ff)*g)>>>8&0xff00ff)|
    (((a&0xff00)*f+(b&0xff00)*g)>>>8&0xff00);
}
// A matched compact Mac stores one bit per pixel, MSB first. The GPU unpacks
// the plane before exposure. Other machines keep a digital RGB signal for ANSI.
export class Frame {
  constructor(v,monaco,theme){
    this.v=v;
    this.graphics=!!v.graphics;
    this.font=matrix(v.model,monaco);
    if(v.id==='wide')this.font.width=9;
    this.x=bounds(v,'x');this.y=bounds(v,'y');
    this.mac=v.model==='mac-128k';
    this.mono=this.mac&&v.width%8===0&&v.aw===v.cols*6&&v.ah>=v.rows*12;
    this.masks=new Map();
    this.stride=this.mono?v.width/8:v.width;
    this.bytes=new Uint8Array(this.stride*v.height*(this.mono?1:4));
    this.pixels=new Uint32Array(this.bytes.buffer,0,Math.floor(this.bytes.length/4));
    this.paper=theme.background==='#c4c4c1';
    this.bg=hex(theme.background);this.fg=hex(theme.foreground);
    this.selection=hex(theme.selectionBackground??'#668570');
    this.palette=palette(theme);
    if(!this.mono)this.pixels.fill(rgba(this.bg));
  }
  clear(){
    if(this.mono)this.bytes.fill(0);
    else this.pixels.fill(rgba(this.bg));
  }
  cell(x,y,text,span=1,cell=null,selected=false,cursor=false){
    const {v,mono,font}=this;
    const left=this.x[x],right=this.x[Math.min(x+span,v.cols)],top=this.y[y],bottom=this.y[y+1];
    let fg=this.fg,bg=this.bg;
    if(cell&&!this.mac){
      fg=attr(cell,true,this.palette,fg);bg=attr(cell,false,this.palette,bg);
      if(cell.isDim())fg=(fg&0xfefefe)>>1;
    }
    const invert=!!cell?.isInverse()!==!!cursor;
    if(invert)[fg,bg]=[bg,fg];
    if(selected){
      if(this.mac)[fg,bg]=[bg,fg];
      else bg=this.selection;
    }
    // A solid coloured space in a TUI must remain visible on a one-bit tube.
    if(this.mac&&cell&&!cell.isBgDefault()&&cell.isFgDefault())[fg,bg]=[bg,fg];
    if(cell?.isInvisible())text='';
    const underline=cell?.isUnderline(),strike=cell?.isStrikethrough();
    if((!text||text===' ')&&!underline&&!strike&&bg===this.bg)return;
    const code=text?.codePointAt(0)??32;
    const fw=font.width*span;
    let rows=text?.length===1?font.glyphs?.[code]:null;
    const w=right-left,h=bottom-top;
    let dots;
    if(this.graphics&&code>=0x2500&&code<=0x259f&&text.length===1){
      // A selected full block has no background pixels to highlight.
      if(selected&&!this.mac&&code===0x2588)fg=this.selection;
      const phase=code>=0x2591&&code<=0x2593?(left&1)+2*(top&1):0;
      const key='dots/'+code+'/'+w+'/'+h+'/'+phase;
      dots=this.masks.get(key);
      if(!dots){
        dots=code<0x2580?box(code-0x2500,w,h):block(code-0x2580,w,h,left,top);
        if(this.masks.size>=1024)this.masks.clear();
        this.masks.set(key,dots);
      }
    }else if(!rows&&text&&text!==' ')rows=missing(text,fw,this.mac?12:10);
    const high=rows?.length??1;
    const gh=this.mac&&h>=13?Math.round(h*12/13):h;
    const ink=rgba(fg),field=rgba(bg);
    let mask;
    if(!dots&&rows&&!mono&&(w%fw||gh%high)){
      const key=w+'/'+gh+'/'+span+'/'+text;
      mask=this.masks.get(key);
      if(!mask){
        if(this.masks.size>=1024)this.masks.clear();
        this.masks.set(key,mask=coverage(rows,fw,w,gh));
      }
    }
    for(let j=0;j<h;j++){
      let row=rows?.[Math.floor((j+.5)*high/gh)]??0;
      if((underline&&j===h-2)||(strike&&j===h>>1))row=-1;
      const start=(j+top)*this.stride;
      for(let i=0;i<w;i++){
        const bit=fw-1-Math.floor((i+.5)*fw/w);
        const on=dots?row===-1||dots[j*w+i]:(row>>bit)&1,px=left+i;
        if(mono){
          if(on?fg!==this.bg:bg!==this.bg)this.bytes[start+(px>>3)]|=128>>(px&7);
        }else if(mask&&row!==-1){
          const value=mask[j*w+i]??0;
          this.pixels[start+px]=blend(ink,field,Math.min(1,value*1.14));
        }else this.pixels[start+px]=on?ink:field;
      }
    }
  }
  update(term,range){
    const b=term.buffer.active,s=term.getSelectionPosition();
    const start=range?.start??0,end=Math.min(this.v.rows-1,range?.end??this.v.rows-1);
    const first=this.y[start],last=this.y[end+1];
    if(this.mono)this.bytes.fill(0,first*this.stride,last*this.stride);
    else this.pixels.fill(rgba(this.bg),first*this.stride,last*this.stride);
    const cell=b.getNullCell();
    // xterm 6 has no public query for DECTCEM. Keep its private flag isolated
    // and default to an ordinary visible cursor if the API changes.
    const visible=!term._core?.coreService?.isCursorHidden;
    for(let y=start;y<=end;y++){
      const index=b.viewportY+y,line=b.getLine(index);
      if(!line)continue;
      for(let x=0;x<this.v.cols;x++){
        if(!line.getCell(x,cell)||!cell.getWidth())continue;
        const selected=s&&(index>s.start.y||index===s.start.y&&x>=s.start.x)&&
          (index<s.end.y||index===s.end.y&&x<s.end.x);
        const cursor=visible&&index===b.baseY+b.cursorY&&x===Math.min(b.cursorX,this.v.cols-1);
        this.cell(x,y,cell.getChars(),cell.getWidth(),cell,selected,cursor);
      }
    }
    return range?[first,last]:[0,this.v.height];
  }
}
