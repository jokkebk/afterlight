import {CabinetRenderer} from '../../lib/crt/cabinets/gpu.mjs';
import {optics} from './optics.mjs';
import {Source} from './source.mjs';
import {machinePicture} from './signal.mjs';
import {cardPNG,machine,maxCardBytes,readCard} from './machine.mjs';
import {layoutVideo} from './video.mjs';

// A separate rendering surface with fixed copy. Never capture the window,
// terminal, theme editor, clipboard or user-provided pixels.
export async function renderCard(state,theme,monaco){
  const s=machine(state);
  const v=layoutVideo(s,1320,880);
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
    const lines=['╭────────────────────────────────╮','│       A F T E R L I G H T      │',
      '╰────────────────────────────────╯','',s.model.toUpperCase()+'   /   '+v.cols+' x '+v.rows,
      '', 'READY.'];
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

export function machineCards({current,apply,crt,monaco,notice,ready}){
  const save=document.getElementById('save-card'),open=document.getElementById('open-card');
  const file=document.getElementById('card-file');
  let busy=false;
  async function run(message,action){
    if(busy||!ready())return;
    busy=save.disabled=open.disabled=true;
    notice('');
    try{await action();}
    catch{notice(message);}
    finally{busy=save.disabled=open.disabled=false;}
  }
  save.onclick=()=>run('Could not save this machine PNG. Check the destination and try again.',async()=>{
    const s=current();
    const png=await renderCard(s,crt.themeFor(s.model,s.color),monaco);
    if(window.desktop.saveCard){
      await window.desktop.saveCard(new Uint8Array(await png.arrayBuffer()));
    }else{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(png);a.download='Afterlight-'+s.model+'.png';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }
  });
  const load=f=>run('Could not read the settings. Use an original Afterlight PNG with its metadata intact.',async()=>{
    if(!f||f.size>maxCardBytes)throw Error();
    const state=readCard(new Uint8Array(await f.arrayBuffer()));
    if(!ready())return;
    const v=layoutVideo(state,innerWidth,document.querySelector('.viewport').clientHeight);
    const size=v.cols+' × '+v.rows+(state.grid==='fit'?' (Fit window)':'');
    if(confirm('Apply '+state.model+' · '+state.color+' · '+state.choice.stop+' · '+size+
        '? This updates the picture and may resize every tab in this window.'))await apply(state);
  });
  open.onclick=()=>file.click();
  file.onchange=()=>{if(file.files.length)load(file.files[0]);file.value='';};
  for(const type of ['dragover','drop'])window.addEventListener(type,event=>{
    if(!event.dataTransfer?.types.includes('Files'))return;
    event.preventDefault();
    if(type==='drop')load(event.dataTransfer.files[0]);
  });
}
