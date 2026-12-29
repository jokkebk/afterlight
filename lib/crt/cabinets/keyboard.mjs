import {fontFamily} from './fonts/index.mjs';
import {classicName} from './classic-keys.mjs';
import {model,height,keySlots} from './keyboard-model.mjs';
import {keyboardAudio} from './keyboard-audio.mjs';
import {keyboardRenderer} from './keyboard-gpu.mjs';

const schemes={
  'adm-3a':['LEAR SIEGLER   /   ADM-3A','#001011','#abead9','#6dbcac'],
  'dec-vt100':['DIGITAL   /   VT100','#091018','#d4e6f4','#9bafc1'],
  'mac-128k':['MACINTOSH   /   128K','#1b1916','#f5eede','#b6ad98'],
  'commodore-1702':['HOME COMPUTER','#30268b','#b9baff','#756cd2'],
  'ibm-5153':['PERSONAL COMPUTER','#00102c','#a5ecff','#f2cb68'],
  'aster-73':['ASTER   /   73','#130901','#ffbf6a','#db8135'],
  'terminal-74':['TERMINAL   /   74','#021008','#97ffb2','#49bd83']
};
const physicalNames={Backspace:'⌫',Enter:'Return',CapsLock:'Caps',' ':'Space',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Escape:'Esc',
  Control:'Ctrl',AltGraph:'Alt',NumpadEnter:'Return',Shift:'Shift',Alt:'Alt',
  Tab:'Tab',Home:'Home',End:'End',NumpadAdd:'+',NumpadSubtract:'-',NumpadDivide:'/',NumpadDecimal:'.',
  BracketLeft:'Å',BracketRight:'^',Semicolon:'Ö',Quote:'Ä',Comma:',',Period:'.',Slash:'/',Minus:'+',Equal:'-'};
const lighting=new WeakMap();

// Physical presses, pointer holds and one-shot modifiers can coexist.
// The spring runs only until the final key settles.
function mechanism(board,canvas,audio){
  let gpu,frame,current,keys=[],over=0,power=true,spill=[0,0,0],dirty=true;
  const strokes=new Float32Array(keySlots);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function schedule(){
    if(!frame&&gpu&&!board.hidden)frame=requestAnimationFrame(draw);
  }
  function draw(now){
    frame=0;
    if(!gpu||board.hidden||!canvas.clientWidth)return;
    const sample=Number(board.dataset.samples)||devicePixelRatio;
    const w=Math.min(4096,Math.round(canvas.getBoundingClientRect().width*sample));
    const h=Math.round(w*current.m.frameHeight/current.m.frameWidth);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    let moving=false;
    for(const k of keys){
      const dt=Math.max(0,now-k.start),prev=strokes[k.index];
      let v;
      if(reduced.matches)v=+k.down;
      else if(k.down||now<k.until){
        v=1-(1-k.from)*Math.pow(Math.max(0,1-dt/42),2);
        moving||=dt<42||!k.down;
      }else{
        const t=Math.max(0,now-k.until)/112;
        v=t<1?Math.exp(-5*t)*Math.cos(5.3*t):0;
        moving||=t<1;
      }
      strokes[k.index]=v;
      dirty||=prev!==strokes[k.index];
    }
    gpu.draw(strokes,over,spill,power,dirty);
    dirty=false;
    if(moving)schedule();
  }
  function switchKey(k,source,active){
    if(!k)return;
    if(source!=='latched'&&k[source]!==active)audio.sound(k,active);
    k[source]=active;
    if(board.hidden)return;
    const down=k.pointer||k.physical||k.latched;
    if(k.down===down)return;
    const now=performance.now();
    k.down=down;
    k.button.classList.toggle('pressed',down);
    if(down){k.start=now;k.from=strokes[k.index];}
    else k.until=Math.max(k.start+73,now);
    schedule();
  }
  function reset(){
    audio.reset();
    for(const k of keys){
      k.down=k.latched=k.pointer=k.physical=false;k.until=-Infinity;
      k.button.classList.remove('pressed');
    }
    strokes.fill(0);dirty=true;over=0;schedule();
  }
  function load(m,id){
    reset();
    current={m,id};
    keys=m.keys;
    try{
      gpu??=keyboardRenderer(canvas);
      gpu?.upload(m,id,schemes[id][0]);
    }catch(error){gpu=null;console.warn('Keyboard graphics unavailable',error);}
    board.classList.toggle('modeled',!!gpu);
    schedule();
  }
  lighting.set(board,(rgb,on)=>{
    if(power===on&&rgb.every((v,i)=>Math.abs(v/255-spill[i])<.025))return;
    spill=rgb.map(v=>v/255);power=on;schedule();
  });
  new ResizeObserver(schedule).observe(board);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();gpu=null;board.classList.remove('modeled');
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if(current)load(current.m,current.id);
  });
  return {load,reset,switchKey,schedule,hover:index=>{over=index;schedule();}};
}

export function keyboard({board,entry,write,scene,sendKey}){
 let caps=false,shift=false,front,previous;
 // Zooming the camera past the keyboard only hides its mesh.
 const enabled=()=>sendKey?document.body.dataset.view!=='clean':!board.hidden;
 const audio=keyboardAudio(board,entry,enabled);
 const canvas=document.createElement('canvas'),motion=mechanism(board,canvas,audio);
 canvas.setAttribute('aria-hidden','true');
 const keys=new Map(),held=new Map();
 function illuminate(name,value){
  for(const key of keys.get(name)??[])motion.switchKey(key,'latched',value);
 }

 function edit(key,touch){
  let {name}=key;
  if(name==='Repeat'){
    if(!previous)return;
    key=previous;name=key.name;
  }else if(name.length===1||name==='Space')previous=key;
  if(sendKey){sendKey(name,illuminate,key.shift);return;}
  if(name==='Set-up'){document.querySelector('#reveal')?.click();return;}
  if(name==='No scroll'){entry.scrollTop=entry.scrollTop?0:entry.scrollHeight;return;}
  if(['Ctrl','Command','Alt','Break'].includes(name)){release();return;}
  if(name==='Enter'||name==='Line feed')name='Return';
  if(name.startsWith('F')&&name.length>1){scene(Number(name.slice(1))-1);return;}
  if(name==='Esc'){scene(0);return;}
  if(name==='Caps'){caps=!caps;illuminate(name,caps);return;}
  if(name==='Shift'){shift=!shift;illuminate(name,shift);return;}
  const text=entry.value,a=entry.selectionStart,b=entry.selectionEnd;
  const move=i=>entry.setSelectionRange(Math.max(0,i),Math.max(0,i));
  const start=a?text.lastIndexOf('\n',a-1)+1:0,end=text.indexOf('\n',b);
  switch(name){
   case 'Clear': entry.value='';break;
   case 'Delete': entry.setRangeText('',a,a===b?Math.min(a+1,text.length):b,'end');break;
   case '⌫': entry.setRangeText('',a===b?Math.max(0,a-(/[\uDC00-\uDFFF]/.test(text[a-1])?2:1)):a,b,'end');break;
   case '←': move(a===b?a-1:a);break;
   case '→': move(a===b?b+1:b);break;
   case 'Home': move(start);break;
   case 'End': move(end<0?text.length:end);break;
   case '↑': case '↓': {
    const lines=split(text),i=lineAt(lines,a),line=lines[i+(name==='↑'?-1:1)];
    if(line)move(line.start+Math.min(a-lines[i].start,line.text.length));
    break;
   }
   default:{
    const value={Space:' ',Return:'\n',Tab:'  ','Here is':'ADM-3A'}[name]??(shift&&key.shift?key.shift:caps!==shift?name:name.toLowerCase());
    if(text.length-b+a+value.length<=entry.maxLength)entry.setRangeText(value,a,b,'end');
   }
  }
  shift=false;illuminate('Shift',false);
  write(!touch);
 }
 function release(){
   caps=shift=false;previous=null;held.clear();motion.reset();
 }
 if(!sendKey){
   entry.oninput=()=>write(false);
   entry.onselect=()=>{if(!entry.hidden&&document.activeElement===entry)write(false);};
 }
 // Capture before xterm consumes navigation and control chords. Input itself
 // remains entirely with the terminal or the studio's native textarea.
 window.addEventListener('keydown',e=>{
   if(!enabled()||e.isComposing||!e.isTrusted)return;
   if(!entry.contains(e.target)){
     if(sendKey||!board.offsetWidth||e.target!==document.body||e.key.length!==1||
       e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented||entry.value.length>=entry.maxLength)return;
     e.preventDefault();entry.setRangeText(e.key,entry.selectionStart,entry.selectionEnd,'end');write();
   }
   if(e.repeat)return;
   const code=e.code||e.key;
   const name=code==='NumpadEnter'&&!keys.has('Enter')?'Return':classicName(front,code)??physicalNames[e.key]??physicalNames[code]??
     (/^(Digit[0-9]|Key[A-Z]|Numpad[0-9])$/.test(code)?code.slice(-1):e.key.toUpperCase());
   const group=keys.get(name)??(front==='commodore-1702'&&/^F[2468]$/.test(name)?keys.get('F'+(Number(name[1])-1)):null);
   if(!group)return;
   const key=code.endsWith('Right')||code.startsWith('Numpad')?group.at(-1):group[0];
   held.set(code,key);motion.switchKey(key,'physical',true);
 },true);
 window.addEventListener('keyup',e=>{
   if(!e.isTrusted)return;
   const code=e.code||e.key;
   const k=held.get(code);
   held.delete(code);
   if(k&&![...held.values()].includes(k))motion.switchKey(k,'physical',false);
 },true);
 window.addEventListener('blur',release);
 const stage=board.parentElement;
 const fitsPad=()=>stage.clientWidth>0&&document.documentElement.clientWidth>=stage.clientWidth*1.49;
 let lastCamera;
 const resize=new ResizeObserver(()=>{
   if(front==='adm-3a'&&!board.hidden&&board.classList.contains('pad')!==fitsPad())build(front,lastCamera);
 });
 resize.observe(document.documentElement);
 resize.observe(stage);
 function build(id,camera){
   lastCamera=camera;
   const pad=id==='adm-3a'&&fitsPad();
   board.classList.toggle('pad',pad);
   front=id;release();board.replaceChildren();keys.clear();
   audio.select(schemes[id]?id:null);
   if(!schemes[id])return;
   const m=model(id,camera,!!sendKey,pad);
   board.style.setProperty('--lead',m.extra*100+'cqw');
   board.style.setProperty('--depth',(m.frameHeight-height-m.extra)*100+'cqw');
   if(m.dial){
     stage.querySelector('.picture').style.setProperty('--dial-x',50+(m.dial[0]-.5)*m.frameWidth*100+'cqw');
     stage.querySelector('.picture').style.setProperty('--dial-y',m.dial[1]*m.frameHeight*100+'cqw');
   }
   board.append(canvas);
   m.keys.forEach((key,i)=>{
     const {name,shift,corners}=key,b=document.createElement('button');
     Object.assign(key,{index:i+1,button:b,down:false,physical:false,latched:false,pointer:false,until:-Infinity});
     const xs=corners.map(v=>v[0]),ys=corners.map(v=>v[1]);
     const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
     b.type='button';b.tabIndex=-1;b.dataset.key=name;
     if(key.pad)b.dataset.pad='';
     b.setAttribute('aria-label',key.legend?.replace('|',' ')??name);
     if(key.legend)b.title=({Command:'Command · Control in the terminal',Break:'Break · Ctrl+C',
       'No scroll':'Review scrollback / return to live output','Here is':'Type ADM-3A',
       'Set-up':'Picture controls',Clear:'Clear screen · Ctrl+L'})[name]??b.getAttribute('aria-label');
     b.textContent=name==='Space'?'':name;
     if(shift)b.dataset.shift=shift;
     if(!sendKey&&/^F\d+$/.test(name))b.title='Switch scene '+name.slice(1);
     const points=corners.map(([u,v])=>(u-x)*100/w+'% '+(v-y)*100/h+'%');
     Object.assign(b.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%',
       clipPath:'polygon('+points.join(',')+')'});
     b.onpointerdown=e=>{
       if(e.button!==0)return;
       e.preventDefault();motion.switchKey(key,'pointer',true);
     };
     b.onpointerup=b.onpointercancel=()=>motion.switchKey(key,'pointer',false);
     b.onpointerenter=()=>motion.hover(key.index);
     b.onpointerleave=()=>{motion.hover(0);motion.switchKey(key,'pointer',false);};
     b.onclick=e=>{
       if(!e.detail){motion.switchKey(key,'pointer',true);motion.switchKey(key,'pointer',false);}
       edit(key,e.pointerType==='touch');
     };
     if(!keys.has(name))keys.set(name,[]);
     keys.get(name).push(key);
     board.append(b);
   });
   motion.load(m,id);
 }
 build.release=release;
 build.resample=scale=>{board.dataset.samples=scale;motion.schedule();};
 return build;
}

const cols=36;
function split(value){
 const lines=[];
 let start=0;
 for(const part of value.split('\n')){
  for(let i=0;i<=part.length;i+=cols)lines.push({start:start+i,text:part.slice(i,i+cols)});
  start+=part.length+1;
 }
 return lines;
}
const lineAt=(lines,i)=>lines.findLastIndex(line=>line.start<=i);
export function paintText(canvas,id,entry){
 const [title,paper,ink,accent]=schemes[id]??schemes['terminal-74'];
 const c=canvas.getContext('2d'),lines=split(entry.value);
 const a=entry.selectionStart,b=entry.selectionEnd,cursor=entry.selectionDirection==='backward'?a:b;
 const active=lineAt(lines,cursor),top=Math.max(0,active-11);
 c.fillStyle=paper;c.fillRect(0,0,960,720);
 c.font='34px '+fontFamily(id);c.fillStyle=ink;c.fillText(title,76,96);
 c.fillStyle=accent;c.fillText('LOCAL',776,96);c.fillRect(76,119,805,4);
 c.font='36px '+fontFamily(id);
 const dx=c.measureText('M').width;
 lines.slice(top,top+12).forEach(({start,text},row)=>{
  const y=178+row*42;
  for(let i=0;i<=text.length;i++){
   const x=95+i*dx,k=start+i,selected=k>=a&&k<b||a===b&&k===a;
   if(selected){c.fillStyle=ink;c.fillRect(x,y-30,dx+1,36);}
   c.fillStyle=selected?paper:ink;c.fillText(text[i]??'',x,y);
  }
 });
}

// Approximate spill on the desk from a sparse sample of the source. Reading the
// GPU's housing texture here would stall animation. The bottom rows have more weight.
export function lightKeys(board,bytes,p,tint){
 if(board.hidden)return;
 const samples=[0,0,0];
 for(let y=5;y<200;y+=10)for(let x=5;x<320;x+=10){
  const i=4*(y*320+x),weight=(y+1)/200;
  for(let c=0;c<3;c++)samples[c]+=weight*(bytes[i+c]/255)**2;
 }
 const luma=.213*samples[0]+.715*samples[1]+.072*samples[2];
 const gain=p.power&&!p.lightingOnly?p.exposure*p.drive*p.bounce:0;
 const rgb=(tint?tint.map(v=>v*luma):samples).map(v=>Math.round(255*Math.sqrt(Math.min(1,gain*v/320))));
 lighting.get(board)?.(rgb,p.power);
}
