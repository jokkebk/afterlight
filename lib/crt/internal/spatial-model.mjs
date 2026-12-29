// Spatial research model v0.1. Coordinates are source-cell units; values are linear excitation.
export const SW=192, SH=120;
export function cdf(x){
 if(x<=-8)return 0;if(x>=8)return 1;
 const z=Math.abs(x),t=1/(1+.2316419*z);
 const p=.3989422804014327*Math.exp(-z*z/2)*t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
 return x>=0?1-p:p;
}
function primitive(x,s){if(x>8*s)return x;if(x<-8*s)return 0;return x*cdf(x/s)+s*.3989422804014327*Math.exp(-.5*(x/s)**2);}
// Integral over [a,b] of a Gaussian-convolved, unit-height source cell [j,j+1].
export function cellIntegral(a,b,j,s){
 if(b<=j-8*s||a>=j+1+8*s)return 0;
 return Math.max(0,primitive(b-j,s)-primitive(a-j,s)-primitive(b-j-1,s)+primitive(a-j-1,s));
}
export function maskIntervals(a,b,pitch,phase,fill,channel){
 const out=[];
 for(let k=Math.floor((a-phase)/pitch)-1;k<=Math.floor((b-phase)/pitch)+1;k++){
  const center=phase+(k+(channel+.5)/3)*pitch;
  const lo=Math.max(a,center-pitch*fill/6),hi=Math.min(b,center+pitch*fill/6);
  if(hi>lo)out.push([lo,hi]);
 }return out;
}
export function maskAt(x,p,channel){if(!p.mask)return 1;const q=((x-p.phase)/p.pitch%1+1)%1;return Math.abs(q-(channel+.5)/3)<p.fill/6?1:0;}
export function xWeight(a,b,j,p,channel,mode='coupled'){
 if(!p.mask)return cellIntegral(a,b,j,p.sx)/(b-a);
 const intervals=maskIntervals(a,b,p.pitch,p.phase,p.fill,channel);
 if(mode==='point')return cellIntegral(a,b,j,p.sx)/(b-a)*maskAt((a+b)/2,p,channel);
 if(mode==='decoupled')return cellIntegral(a,b,j,p.sx)/(b-a)*intervals.reduce((s,[lo,hi])=>s+hi-lo,0)/(b-a);
 return intervals.reduce((s,[lo,hi])=>s+cellIntegral(lo,hi,j,p.sx),0)/(b-a);
}
export function reference(src,w,h,p,mode='coupled',{sourceWidth=SW,sourceHeight=SH}={}){
 const horizontal=new Float64Array(w*sourceHeight*3),out=new Float32Array(w*h*4);
 const dx=sourceWidth/w,dy=sourceHeight/h;
 for(let x=0;x<w;x++){
  const a=x*dx+p.shift,b=a+dx;
  const first=Math.max(0,Math.floor(a-8*p.sx)-1),last=Math.min(sourceWidth-1,Math.ceil(b+8*p.sx));
  const weights=[];for(let j=first;j<=last;j++)weights.push([j,[0,1,2].map(c=>xWeight(a,b,j,p,c,mode))]);
  for(let y=0;y<sourceHeight;y++)for(const [j,ww] of weights)for(let c=0;c<3;c++)horizontal[(y*w+x)*3+c]+=src[(y*sourceWidth+j)*4+c]*ww[c];
 }
 for(let y=0;y<h;y++){
  const a=y*dy,b=a+dy;
  const first=Math.max(0,Math.floor(a-8*p.sy)-1),last=Math.min(sourceHeight-1,Math.ceil(b+8*p.sy));
  for(let j=first;j<=last;j++){
   const weight=(cdf((b-j-.5)/p.sy)-cdf((a-j-.5)/p.sy))/dy;
   for(let x=0;x<w;x++)for(let c=0;c<3;c++)out[(y*w+x)*4+c]+=horizontal[(j*w+x)*3+c]*weight;
  }
  for(let x=0;x<w;x++)out[(y*w+x)*4+3]=1;
 }return out;
}
export function metrics(a,b){let squared=0,sum=0,max=0,signal=0,n=a.length/4*3;
 for(let i=0;i<a.length;i++)if(i%4!==3){const e=Math.abs(a[i]-b[i]);sum+=e;squared+=e*e;max=Math.max(max,e);signal+=a[i]*a[i];}
 return {mae:sum/n,rmse:Math.sqrt(squared/n),maxAbsolute:max,relativeL2:signal?Math.sqrt(squared/signal):0};
}
// A tiny deterministic bitmap alphabet. Source generation is deliberately separate from display simulation.
const FONT={A:'01110/10001/10001/11111/10001/10001/10001',B:'11110/10001/10001/11110/10001/10001/11110',C:'01111/10000/10000/10000/10000/10000/01111',D:'11110/10001/10001/10001/10001/10001/11110',E:'11111/10000/10000/11110/10000/10000/11111',F:'11111/10000/10000/11110/10000/10000/10000',G:'01111/10000/10000/10111/10001/10001/01111',H:'10001/10001/10001/11111/10001/10001/10001',I:'111/010/010/010/010/010/111',J:'00111/00010/00010/00010/10010/10010/01100',K:'10001/10010/10100/11000/10100/10010/10001',L:'10000/10000/10000/10000/10000/10000/11111',M:'10001/11011/10101/10101/10001/10001/10001',N:'10001/11001/11001/10101/10011/10011/10001',O:'01110/10001/10001/10001/10001/10001/01110',P:'11110/10001/10001/11110/10000/10000/10000',Q:'01110/10001/10001/10001/10101/10010/01101',R:'11110/10001/10001/11110/10100/10010/10001',S:'01111/10000/10000/01110/00001/00001/11110',T:'11111/00100/00100/00100/00100/00100/00100',U:'10001/10001/10001/10001/10001/10001/01110',V:'10001/10001/10001/10001/10001/01010/00100',W:'10001/10001/10001/10101/10101/11011/10001',X:'10001/10001/01010/00100/01010/10001/10001',Y:'10001/10001/01010/00100/00100/00100/00100',Z:'11111/00001/00010/00100/01000/10000/11111','0':'01110/10001/10011/10101/11001/10001/01110','1':'010/110/010/010/010/010/111','2':'01110/10001/00001/00010/00100/01000/11111','3':'11110/00001/00001/01110/00001/00001/11110','4':'10010/10010/10010/11111/00010/00010/00010','5':'11111/10000/10000/11110/00001/00001/11110','6':'01110/10000/10000/11110/10001/10001/01110','7':'11111/00001/00010/00100/01000/01000/01000','8':'01110/10001/10001/01110/10001/10001/01110','9':'01110/10001/10001/01111/00001/00001/01110','.':'0/0/0/0/0/1/1',':':'0/1/1/0/1/1/0','-':'000/000/000/111/000/000/000','/':'00001/00010/00010/00100/01000/01000/10000','>':'100/010/001/000/001/010/100'};
export function fixture(kind='reader'){
 if(kind==='mono'){const s=fixture('reader');for(let i=0;i<s.length;i+=4){const y=.2126*s[i]+.7152*s[i+1]+.0722*s[i+2];s[i]=s[i+1]=s[i+2]=y;}return s;}
 const s=new Float32Array(SW*SH*4);
 const dot=(x,y,v)=>{if(x<0||y<0||x>=SW||y>=SH)return;const i=(y*SW+x)*4;for(let c=0;c<3;c++)s[i+c]=Array.isArray(v)?v[c]:v;s[i+3]=1;};
 const text=(str,x,y,v=1)=>{for(const ch of str){const rows=(FONT[ch]||'000/000/000/000/000/000/000').split('/');rows.forEach((r,yy)=>[...r].forEach((q,xx)=>{if(q==='1')dot(x+xx,y+yy,v);}));x+=rows[0].length+1;}};
 if(kind==='reader'){
  text('CRT / RESEARCH LAB',10,10,.9);for(let x=10;x<182;x++)dot(x,23,.3);
  text('LIGHT FROM A BEAM',10,32,.8);text('192 X 120 SOURCE',10,45,.6);text('SMALL TYPE. FINE LINES.',10,58,.75);text('R G B / WHITE',10,77,.7);
  for(let x=10;x<180;x++)for(let y=91;y<104;y++)dot(x,y,x<52?[.9,0,0]:x<94?[0,.9,0]:x<136?[0,0,.9]:.9);
 }else if(kind==='patterns'){
  for(let y=8;y<SH-8;y++)for(let x=8;x<SW-8;x++){
   const v=y<35?((x%2)?1:0):y<63?((y%2)?1:0):y<90?((x+y)%2):Math.floor((x-8)/11)/15;dot(x,y,v);
  }
 }else if(kind==='impulse'){dot(96,60,1);for(let y=20;y<50;y++)dot(45,y,.75);for(let x=115;x<165;x++)dot(x,85,.75);}
 else if(kind==='white')for(let y=0;y<SH;y++)for(let x=0;x<SW;x++)dot(x,y,1);
 return s;
}
