import {project} from '../../lib/crt/cabinets/model.mjs';
import {stops,colors,settings} from './signal.mjs';
import {library,libraryItems,read,tuningKey,restoreChoice,legacyPresets,factory} from './themes.mjs';

const $=id=>document.getElementById(id);
const wrap=(n,len)=>(n%len+len)%len;
const clamp=n=>Math.min(100,Math.max(0,n));
const aster=['raster','snow','roll','drift'];

// Each window owns its picture. Library edits never change a running shell.
export function tuning(term,change){
  const button=$('explore'),dials=$('dials');
  let model,color,choice,position=0,items;
  function refresh(){
    items=[factory(model),...libraryItems()];
    position=Math.max(0,items.findIndex(t=>(t.color??color)===color&&
      JSON.stringify(t.choice)===JSON.stringify(choice)));
  }
  function restore(id){
    model=id;
    const saved=read(tuningKey(id)),initial=factory(id);
    color=colors.includes(saved?.color)?saved.color:initial.color;
    choice=saved?.[color]?restoreChoice(saved[color],legacyPresets()):
      color===initial.color?initial.choice:settings();
    refresh();
  }
  restore('terminal-74');
  const strength=()=>choice.stop==='custom'?choice.custom.amount:choice.amount;
  function sync(){
    const n=position/Math.max(1,items.length-1),level=strength()/100;
    dials.style.setProperty('--angle',(n-.5)*275+'deg');
    button.dataset.color=color;
    button.style.setProperty('--glow',(level*4).toFixed(1)+'px');
    change(choice,model==='aster-73'?aster.map(k=>choice.stop===k?level:0)
      :[n,level,colors.indexOf(color)/(colors.length-1)],color);
  }
  function store(){
    const key=tuningKey(model);
    try{localStorage.setItem(key,JSON.stringify({...read(key),[color]:choice,color}));}
    catch{console.warn('Unable to persist the current theme');}
    sync();
  }
  function apply(state,persist=true){
    color=state.color;choice=settings(state.choice);
    refresh();if(persist)store();else sync();
  }
  window.addEventListener('storage',e=>{if(e.key===library)refresh();});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',sync);
  // A bezel knob changes optics only. Never change cabinet or PTY size.
  function step(n){
    position=wrap(position+n,items.length);
    const item=items[position];
    color=item.color??color;
    choice=item.choice;
    store();
  }
  function wheel(b,turn){
    let last=-Infinity;
    b.onwheel=e=>{
      e.preventDefault();
      if(!e.deltaY||e.timeStamp-last<100)return;
      last=e.timeStamp;turn(Math.sign(e.deltaY));term.focus();
    };
  }
  wheel(button,step);
  function dial(label,x,y,mode,extra=false){
    const b=document.createElement('button');
    b.type='button';b.title=label+' · Click, drag or scroll';
    b.setAttribute('aria-label',label);
    b.className=extra?'dial added':'dial';
    b.style.left=x*100+'%';b.style.top=y*100+'%';
    if(extra)b.innerHTML='<span class="rotary"></span>';
    let drag,moved;
    const turn=(n,click=false)=>{
      if(mode==='stop')step(n);
      else if(mode==='color'){color=colors[wrap(colors.indexOf(color)+n,colors.length)];store();}
      else{
        const id=mode==='amount'?(choice.stop==='clean'?'raster':choice.stop):mode;
        if(click&&mode!=='amount')choice={...choice,stop:choice.stop===id?'clean':id};
        else{
          const value=strength(),amount=click&&value===100?10:clamp(value+n*(click?10:5));
          choice={...choice,stop:id,amount};
          if(id==='custom')choice.custom={...choice.custom,amount};
        }
        store();
      }
    };
    b.onpointerdown=e=>{
      if(e.button!==0)return;
      b.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,last:0};moved=false;
    };
    b.onpointermove=e=>{
      if(!drag)return;
      const n=Math.trunc((e.clientX-drag.x+drag.y-e.clientY)/(mode==='stop'?16:9));
      if(n===drag.last)return;
      turn(n-drag.last);moved=true;drag.last=n;
    };
    b.onclick=e=>{
      if(!e.detail||!moved)turn(e.shiftKey?-1:1,true);
      drag=null;term.focus();
    };
    b.onpointerup=()=>{drag=null;term.focus();};
    b.onpointercancel=()=>{drag=null;};
    wheel(b,turn);
    dials.append(b);
  }
  function mount(m){
    if(m.id!==model)restore(m.id);
    dials.replaceChildren();
    // Make the period controls and the VT100 nameplate double as preset
    // selectors. Keep the hardware face free of additional labels and knobs.
    const anchor={'dec-vt100':[163,-42,2],'mac-128k':[-88,-134,-10]}[model];
    if(anchor)dial('Picture preset',...project(anchor,m.camera),'stop');
    if(model==='adm-3a')dial('Picture preset',.87,.85,'stop',true);
    if(model==='terminal-74')dial('Picture preset',.835,.914,'stop',true);
    if(model==='commodore-1702')dial('Picture preset',.741,.903,'stop',true);
    m.controls.filter(c=>c.type==='dial').forEach((control,i)=>{
      const [x,y]=project(control.center,m.camera);
      const role=model==='aster-73'?aster[i]:['stop','amount','color'][i];
      const label=stops.find(s=>s.id===role)?.label??['Picture preset','Effect strength','Phosphor'][i];
      dial(label,x,y,role);
    });
    if(model==='aster-73')dial('Picture preset',.867,.856,'stop',true);
    sync();
  }
  sync();
  return {mount,apply,refresh,snapshot:()=>({color,choice})};
}
