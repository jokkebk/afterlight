import {CabinetRenderer} from '../../lib/crt/cabinets/gpu.mjs';
import {optics} from './optics.mjs';
import {Source} from './source.mjs';
import {machinePicture} from './signal.mjs';
import {cardPNG,machine} from './machine.mjs';
import {skyline} from './skyline.mjs';
import {readPicture} from './card-image.mjs';
import {layoutVideo} from './video.mjs';

// A separate rendering surface with fixed copy. Never capture the window,
// terminal, theme editor, clipboard or user-provided pixels.
export async function renderCard(state,theme,monaco){
  const s=machine(state);
  // Keep the art on a predictable grid even for a custom signal or Fit window.
  const v=layoutVideo({...s,mode:'1',grid:'native'},1320,880);
  v.graphics=s.graphics;
  const canvas=document.createElement('canvas');
  const r=new CabinetRenderer(canvas,512,342,{compact:true,optics});
  let source;
  try{
    const manifest=await r.load(s.model);
    const [width,height]=manifest.bake.output;
    canvas.width=1280;canvas.height=Math.round(1280*height/width);
    source=new Source(r,monaco);
    source.setup(v,theme);
    const f=source.frame;
    const lines=skyline(s);
    for(const [j,line] of lines.entries()){
      const x=Math.floor((v.cols-line.length)/2),y=Math.floor((v.rows-lines.length)/2)+j;
      for(let k=0;k<line.length;k++)f.cell(x+k,y,line[k]);
    }
    source.upload();
    const p=machinePicture(s.model,s.color,s.choice);
    p.video=v;p.transparent=false;
    source.draw(p,1.75,null,true,true);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve));
    return cardPNG(new Uint8Array(await blob.arrayBuffer()),s);
  }finally{
    source?.dispose();
    r.dispose();
    r.gpu.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

export function machineCards({current,apply,crt,monaco,notice,ready,focus}){
  const $=id=>document.getElementById(id);
  const save=$('save-card'),copy=$('copy-card'),open=$('open-card'),file=$('card-file');
  const status=$('card-status'),hint=status.textContent;
  const offer=$('card-offer');
  let busy=false,reset,pending;
  async function run(message,action){
    if(busy||!ready())return;
    busy=save.disabled=copy.disabled=open.disabled=true;
    if(message){
      clearTimeout(reset);
      status.textContent=hint;
      notice('');
    }
    try{await action();}
    catch{
      if(!message)return; // An ordinary paste has no sharing UI.
      notice(message);
      reset=setTimeout(()=>{if($('notice').textContent===message)notice('');},6000);
    }finally{busy=save.disabled=copy.disabled=open.disabled=false;}
  }
  function picture(s){
    return renderCard(s,crt.themeFor(s.model,s.color),monaco);
  }
  copy.onclick=()=>run('Could not copy the picture. Use Save PNG instead.',async()=>{
    status.textContent='Making picture…';
    try{
      if(window.desktop.copyCard){
        const png=await picture(current());
        await window.desktop.copyCard(new Uint8Array(await png.arrayBuffer()));
      }else{
        // Call write during the click, passing the still-rendering image.
        if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error('Clipboard unavailable');
        const png=picture(current());
        await Promise.all([png,navigator.clipboard.write([new ClipboardItem({'image/png':png})])]);
      }
    }finally{status.textContent=hint;}
    status.textContent='Picture copied. Paste it into another Afterlight window.';
    reset=setTimeout(()=>{status.textContent=hint;},4000);
  });
  save.onclick=()=>run('Could not save this machine PNG. Check the destination and try again.',async()=>{
    const s=current(),png=await picture(s);
    if(window.desktop.saveCard){
      await window.desktop.saveCard(new Uint8Array(await png.arrayBuffer()));
    }else{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(png);a.download='Afterlight-'+s.model+'.png';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }
  });
  function summary(){
    if(!pending)return;
    const v=layoutVideo(pending,innerWidth,document.querySelector('.viewport').clientHeight);
    const size=v.cols+' × '+v.rows+(pending.grid==='fit'?' (Fit window)':'');
    $('card-summary').textContent=pending.color+' · '+pending.choice.stop+' · '+size+
      '. Applying these settings may resize every tab in this window.';
  }
  window.addEventListener('resize',summary);
  function clear(){
    offer.hidden=true;pending=null;
  }
  $('card-keep').onclick=()=>{clear();focus();};
  $('card-apply').onclick=()=>run('Could not apply the machine settings.',async()=>{
    const state=pending;
    clear();
    if(state)await apply(state);
  });
  const invalid='Could not read this machine. Try the original PNG or a larger, uncropped picture.';
  const load=(f,quiet=false)=>run(quiet?null:invalid,async()=>{
    clear();
    const state=await readPicture(f);
    if(!ready())return;
    pending=state;
    const name=Array.from($('monitor').options).find(o=>o.value===state.model).textContent;
    $('card-machine').textContent=name+' settings found';
    summary();offer.hidden=false;
    if(!quiet)$('card-keep').focus({preventScroll:true});
  });
  open.onclick=()=>file.click();
  file.onchange=()=>{if(file.files.length)load(file.files[0]);file.value='';};
  // Observe paste without cancelling xterm's event. In particular
  // never bind Ctrl+V or access the clipboard on behalf of a terminal app.
  // With View options open the user can explicitly import a mixed clipboard
  // item without passing an accompanying filename or caption to the shell.
  window.addEventListener('paste',event=>{
    const data=event.clipboardData;
    if(!data?.files.length||!ready())return;
    const f=Array.from(data.files).find(f=>f.type.startsWith('image/'));
    if(!f)return;
    if($('options').contains(event.target)){
      event.preventDefault();event.stopPropagation();
      load(f);
    }else load(f,true);
  },true);
  for(const type of ['dragover','drop'])window.addEventListener(type,event=>{
    const data=event.dataTransfer;
    if(!data?.types.includes('Files'))return;
    event.preventDefault();event.stopImmediatePropagation();
    if(type==='drop')load(data.files[0]);
  },true);
}
