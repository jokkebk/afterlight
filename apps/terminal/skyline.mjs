// Night Shift v1. The indices are part of the picture format, independent
// of theme names, menu order, user presets and local identifiers.
import {machine} from './machine.mjs';

const models=['terminal-74','aster-73','ibm-5153','commodore-1702','dec-vt100','adm-3a','mac-128k'];
const stops=['clean','raster','grille','bloom','echo','trail','drift','snow','roll','worn','custom'];
const modes=['1','1.25','1.5','2','wide','ega','vga'],grids=['auto','native','80','96','120','132','fit'];
const views=['desk','tube','focus','flat'],colors=['clean','green','amber','white','paper'];
const fields='grille convergence scan texture falloff wear bloom soft glass echo trail grain snowHz sweep period pull magnet'.split(' ');
const pair=(s,list)=>list.includes(s)?[0,list.indexOf(s)]:s.split('x').map(Number);
const wide=model=>model==='mac-128k'||model==='dec-vt100';

function crc(bits){
  let x=0xffff;
  for(const bit of bits)x=((x<<1)^(((x>>15)^Number(bit))?0x1021:0))&65535;
  return x;
}
function payload(s){
  let bits='';
  function put(x,n){
    if(!Number.isInteger(x)||x<0||x>=2**n)throw Error('Value outside skyline format');
    bits+=x.toString(2).padStart(n,'0');
  }
  const c=s.choice,u=c.custom;
  put(0x596,11);put(models.indexOf(s.model),3);
  const [w,h]=pair(s.mode,modes),[cols,rows]=pair(s.grid,grids);
  put(w,12);put(h,11);put(cols,9);put(rows,7);
  put(colors.indexOf(s.color),3);put(stops.indexOf(c.stop),4);put(c.amount,7);put(+c.motion,1);
  put(views.indexOf(s.view),2);put(+s.graphics,1);put(c.snowHz??63,6);
  put(u?stops.indexOf(u.base):0,4);put(u?stops.indexOf(c.previous):0,4);put(u?.amount??0,7);
  // All ones means unset. An explicit zero overrides the underlying preset.
  for(const field of fields){
    const n=field==='period'?8:7,x=u?.edits[field];
    put(x==null?2**n-1:Math.round(x*(field==='period'?10:1)),n);
  }
  put(crc(bits),16);
  return bits;
}

// Twelve interleaved shortened Hamming (24,19) blocks. Consecutive
// windows belong to different blocks. Break up long runs of dark windows.
const mask=n=>Number(((n*719+53)%137)<68);
export function pack(state){
  const bits=payload(machine(state)),out=[];
  for(let k=0;k<12;k++){
    const block=[];
    let parity=0,offset=k*19;
    for(let i=1;i<=24;i++)if(i&(i-1)){
      block[i]=Number(bits[offset++]);
      if(block[i])parity^=i;
    }
    for(const i of [1,2,4,8,16])block[i]=Number(!!(parity&i));
    for(let i=1;i<=24;i++){
      const j=(i-1)*12+k;
      out[j]=block[i]^mask(j);
    }
  }
  return out.join('');
}
export function unpack(raw){
  if(raw.length!==288)return null;
  let bits='';
  for(let k=0;k<12;k++){
    const block=[];
    let pos=0;
    for(let i=1;i<=24;i++){
      const j=(i-1)*12+k;
      block[i]=raw[j]^mask(j);
      if(block[i])pos^=i;
    }
    if(pos>24)return null;
    if(pos)block[pos]^=1;
    for(let i=1;i<=24;i++)if(i&(i-1))bits+=block[i];
  }
  let offset=0;
  function get(n){
    const x=parseInt(bits.slice(offset,offset+n),2);
    offset+=n;
    return x;
  }
  if(get(11)!==0x596||crc(bits.slice(0,212))!==parseInt(bits.slice(212),2))return null;
  const model=models[get(3)],w=get(12),h=get(11),cols=get(9),rows=get(7);
  const mode=w?w+'x'+h:modes[h],grid=cols?cols+'x'+rows:grids[rows];
  const color=colors[get(3)],choice={stop:stops[get(4)],amount:get(7),motion:!!get(1)};
  const view=views[get(2)],graphics=!!get(1),snow=get(6);
  if(snow!==63)choice.snowHz=snow;
  if(choice.stop==='custom'){
    const base=stops[get(4)],previous=stops[get(4)],amount=get(7),edits={};
    for(const field of fields){
      const n=field==='period'?8:7,x=get(n);
      if(x!==2**n-1)edits[field]=field==='period'?x/10:x;
    }
    choice.custom={base,amount,edits};choice.previous=previous;
  }
  // Reject out-of-range values even if a normalizer has defaults for them.
  try{
    const state=machine({model,mode,grid,color,choice,view,graphics});
    return payload(state)===bits?state:null;
  }catch{return null;}
}

export function skyline(state){
  const {model}=state,bits=pack(state);
  const sky=Array.from({length:18},()=>Array(36).fill(' '));
  function draw(x,y,s){for(const c of s)sky[y][x++]=c;}
  draw(2,1,'+');draw(13,0,'.');draw(21,1,'*');draw(32,2,'+');draw(1,3,'.');
  draw(14,3,'(_)');draw(15,2,'_');
  for(const [i,h] of [12,14,12,13,15,12].entries()){
    const x=i*6,y=17-h;
    draw(x,y,' ____ ');
    if(i===1||i===4){draw(x+2,y-1,'/|');draw(x+3,y-2,'+');}
    for(let k=0;k<h;k++){
      let row='|';
      for(let j=0;j<4;j++)row+=k>=12?':':bits[k*24+i*4+j]==='1'?'#':' ';
      draw(x,17-k,row+'|');
    }
  }
  const lines=['A F T E R L I G H T',...sky.map(r=>r.join('')),'====================================',
    model.toUpperCase()+'   /   NIGHT SHIFT','READY.'];
  return wide(model)?lines.map(s=>Array.from(s,c=>c+('_='.includes(c)?c:' ')).join('')):lines;
}

// Measured centres at 1280px width for a full monitor. First and last
// data cell, horizontal/vertical pitch and image height. Separators take
// two extra character columns between buildings.
const frames={
  'terminal-74':[460,703,357/33,27,1006],
  'aster-73':[407,651.5,338/33,25.5,1006],
  'ibm-5153':[419,730,332/33,24,1152],
  'commodore-1702':[304,676,672/33,24.5,1152],
  'dec-vt100':[353-17*247/33,574.25,247/33,18.75,939],
  'adm-3a':[489,608.25,301/33,22.75,951],
  'mac-128k':[476-17*325/33,820.5,325/33,21.5,1633]
};
function samples(data,w,h,model,scale){
  const [left,bottom,dx,dy,height]=frames[model],pitch=wide(model)?2*dx:dx;
  const values=[];
  for(let j=0;j<12;j++)for(let i=0;i<24;i++){
    const x=left+pitch*(i+2*Math.floor(i/4)),y=bottom-dy*j;
    const cx=(x-640)*scale+w/2,cy=(y-height/2)*scale+h/2;
    const l=Math.round(cx-dx*.34),r=Math.round(cx+dx*.34);
    const t=Math.round(cy-dy*.31),b=Math.round(cy+dy*.31);
    if(l<0||r>=w||t<0||b>=h)return null;
    let sum=0;
    for(let row=t;row<=b;row++)for(let col=l;col<=r;col++)sum+=data[row*w+col];
    values.push(sum/((r-l+1)*(b-t+1)));
  }
  return values;
}

// Inverted phosphor and paper both work. Only accept one distinct validated
// record across the whole search, never the first plausible bit pattern.
export function scanSkyline(data,width,height){
  if(width!==1280||height<800||height>1800||data.length!==width*height)return null;
  let answer;
  for(const model of models){
    const fullHeight=frames[model][4];
    for(const trim of [0,8,16,24,32,40,48]){
      const scale=1280/(1280-2*trim);
      if(Math.abs(height-(fullHeight-2*trim)*scale)>8)continue;
      const values=samples(data,width,height,model,scale);
      if(!values)continue;
      const sorted=values.slice().sort((a,b)=>a-b),span=sorted[262]-sorted[25];
      if(span<3)continue;
      for(const fraction of [.5,.4,.6,.32,.68,.24,.76])for(const sign of [1,-1]){
        const mid=sorted[25]+span*fraction;
        const state=unpack(values.map(v=>Number((v-mid)*sign>0)));
        if(state?.model!==model)continue;
        if(answer&&payload(answer)!==payload(state))throw Error('Ambiguous skyline');
        answer=state;
      }
    }
  }
  return answer??null;
}
