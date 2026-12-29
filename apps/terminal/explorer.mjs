import {CabinetRenderer} from '../../lib/crt/cabinets/gpu.mjs';
import {optics} from './optics.mjs';
import {Source} from './source.mjs';
import {Frame} from './frame.mjs';
import {previewNavigation,placement,drawCells,previewCrop} from './preview.mjs';
import {layoutVideo} from './video.mjs';
import {machinePicture,customValue} from './signal.mjs';
import {brackets,axes,control,asMix,discover,changes,pools,defaultPool} from './brackets.mjs';
import {library,libraryItems,recall,factory,themeFrom} from './themes.mjs';
import {inspector} from './inspector.mjs';

const $=key=>document.getElementById('ex-'+key);
const machine=id=>document.querySelector('#monitor option[value="'+id+'"]').textContent;
const resolve=s=>layoutVideo(s,innerWidth,document.querySelector('.viewport').clientHeight);
const size=v=>v.width+' × '+v.height+'   ·   '+v.cols+' × '+v.rows;
const cells=v=>v.cols+' × '+v.rows;
function fixed(s){
  if(s.grid!=='fit')return s;
  const {cols,rows}=resolve(s);
  return {...s,grid:cols+'x'+rows};
}
const titles=new Map([['mode','Signal'],['grid','Grid'],['color','Colour'],...axes.map(c=>[c.id,c.label])]);
const pairs=[['mode','grid'],['bloom','soft'],['scan','grille'],['grain','snowHz'],['color','bloom'],['pull','sweep']];
const label=text=>Object.assign(document.createElement('span'),{textContent:text});

// One offscreen GL context. Cache the digital signals while moving the loupe
// so a drag doesn't re-typeset the same terminal for every tile.
class Proofs {
  constructor(monaco,theme){
    this.canvas=document.createElement('canvas');
    this.renderer=new CabinetRenderer(this.canvas,512,342,{compact:true,optics});
    this.source=new Source(this.renderer,monaco);
    this.theme=theme;
    this.frames=new Map();
  }
  prepare(id){
    if(this.loading!==id){
      this.loading=id;
      this.pending=this.renderer.load(id);
    }
    return this.pending;
  }
  sample(v,color,shot,{col,row},shift){
    v.graphics=document.getElementById('graphics').checked;
    const theme=this.theme(v.model,color);
    const key=[v.model,v.id,v.cols,v.rows,v.graphics,color,shift].join('/');
    const input=shot||$('sample').value.trim()||'$ git diff';
    if(input!==this.input){this.frames.clear();this.input=input;}
    let entry=this.frames.get(key);
    if(!entry){
      entry={frame:new Frame(v,this.source.monaco,theme)};
      if(this.frames.size>=34)this.frames.clear();
      this.frames.set(key,entry);
    }
    const f=entry.frame;
    const changed=this.source.setup(v,theme,f);
    if(col===entry.col&&row===entry.row){
      if(changed)this.source.upload();
      return;
    }
    entry.col=col;entry.row=row;
    f.clear();
    if(shot)drawCells(f,shot,col,row,shift);
    else{
      const ink=f.fg;
      [input,'- gain 0.8','+ gain 0.6'].forEach((line,i)=>{
        if(i&&!f.mac)f.fg=f.palette[i];
        const letters=Array.from(line),left=col-Math.floor(letters.length/2)+shift;
        letters.forEach((ch,j)=>f.cell(left+j,row+i-1,ch));
      });
      f.fg=ink;
    }
    this.source.upload();
  }
  draw(target,state,time,view,pulse=Infinity){
    const {canvas,renderer:r,source}=this;
    const {model,color,choice}=state,v=resolve(state);
    const box=target.getBoundingClientRect();
    if(box.width<2||box.height<2)return;
    const w=Math.min(960,Math.round(box.width*Math.max(2,devicePixelRatio))),h=Math.round(w*box.height/box.width);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const p=machinePicture(model,color,choice);
    if(!choice.motion||matchMedia('(prefers-reduced-motion: reduce)').matches)delete p.trail;
    const pos=placement(v,view);
    this.sample(v,color,view.shot,pos,p.trail?1:0);
    const {crop,extent}=previewCrop(r.asset.manifest,source.frame,pos,view.shot?view.zoom:view.zoom*.8,w/h);
    p.video=v;p.crop=crop;target.extent=extent;
    // Pass the sweep through the sample more often than on the full tube.
    const clock=p.period?(.38+((time/p.period+.075)%.15)-.075)*p.period:time;
    // The short sweep loop never reaches most magnetic pulses. Sample one
    // at its actual intensity so a magnetism-only variation is visible too.
    if(p.magnet)p.previewPulse=.12+time%3.8;
    if(p.trail){
      source.beam.render(source.frame.mono?source.target.t:source.texture,p,Math.max(0,clock-.05));
      this.sample(v,color,view.shot,pos,0);
    }
    // Give each tile an isolated decay interval after the word moves.
    source.draw(p,clock,null,false,true,pulse,.05+(time%.8));
    if(target.width!==w||target.height!==h){target.width=w;target.height=h;}
    target.getContext('2d',{alpha:false}).drawImage(canvas,0,0);
  }
  dispose(){
    this.input=null;this.frames.clear();
    this.source.dispose();
    this.renderer.dispose();
    this.renderer.gpu.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

export function explorer({crt,monaco,terminal,current,apply,focus}){
  const dialog=document.querySelector('#explorer'),board=$('board'),message=$('message');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const x=$('x'),y=$('y'),name=$('name');
  let kind='gallery',base,selected,original,proofs,entries=[],depth=0,compare=false;
  let timer,frame,revision=0;
  const nav=previewNavigation(terminal,()=>render(true));
  const pair=()=>[x.value,y.value];
  let source,pulseStart=-Infinity;
  const inspect=inspector({resolve,select:pick,pulse:()=>{
    $('live').checked=true;pulseStart=performance.now();render();
  }});
  const path=[],range=$('range');
  const roll=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const narrow=matchMedia('(max-width:1119px)');
  const preferences='afterlight.discover.v1';
  const boxes=new Map(),sections=[];
  let seed,strength=55,allowed=defaultPool,sliding=false;
  let showFilters=false;
  for(const [title,items] of pools){
    const field=document.createElement('fieldset'),head=document.createElement('div');
    field.setAttribute('aria-label',title);
    head.className='ex-group';
    const check=(container,text)=>{
      const box=document.createElement('input'),label=document.createElement('label');
      box.type='checkbox';label.append(box,text);container.append(label);
      return box;
    };
    const ids=items.map(item=>item.id);
    const group=check(head,title),only=document.createElement('button');
    only.textContent='Only';only.setAttribute('aria-label','Only '+title);
    only.onclick=()=>configure(ids);
    group.onchange=()=>configure(group.checked?[...allowed,...ids]:allowed.filter(id=>!ids.includes(id)));
    sections.push({group,ids});head.append(only);field.append(head);
    for(const {id,label} of items){
      const box=check(field,label);
      box.id='ex-allow-'+id;
      box.onchange=()=>configure([...boxes].filter(([,b])=>b.checked).map(([k])=>k));
      boxes.set(id,box);
    }
    $('groups').append(field);
  }
  function readPreferences(){
    try{
      const p=JSON.parse(localStorage.getItem(preferences));
      if(Array.isArray(p?.allowed))allowed=[...boxes.keys()].filter(k=>p.allowed.includes(k));
      if(Number.isInteger(p?.strength)&&p.strength>=1&&p.strength<=100)strength=p.strength;
    }catch{}
  }
  function storePreferences(){
    try{localStorage.setItem(preferences,JSON.stringify({strength,allowed}));}catch{}
  }
  function filters(visible){
    $('parameters').hidden=!visible;
    $('vary').setAttribute('aria-expanded',String(visible));
  }
  function syncFilters(){
    range.value=String(strength);
    $('strength').textContent=strength+'%';
    for(const [id,box] of boxes)box.checked=allowed.includes(id);
    for(const {group,ids} of sections){
      const count=ids.filter(id=>allowed.includes(id)).length;
      group.checked=count===ids.length;
      group.indeterminate=count>0&&!group.checked;
    }
    $('vary').textContent='Vary ('+allowed.length+')';
  }
  function toggleFilters(open){
    showFilters=open;filters(open);
    $(open?'done':'vary').focus();
    render();
  }
  $('vary').onclick=()=>toggleFilters($('parameters').hidden);
  $('done').onclick=()=>toggleFilters(false);
  $('all').onclick=()=>configure([...boxes.keys()]);
  $('none').onclick=()=>configure([]);
  $('defaults').onclick=()=>configure(defaultPool);
  dialog.addEventListener('cancel',e=>{
    e.preventDefault();
    if(!$('parameters').hidden)toggleFilters(false);else close();
  });
  function stop(){
    revision++;clearTimeout(timer);cancelAnimationFrame(frame);
  }
  function fail(error){
    stop();
    message.textContent='Preview unavailable. Cancel to return to the terminal.';
    console.warn('Themes',error);
  }
  // During a gesture present all tiles together. For idle animation, spread
  // the work across callbacks. Group equal signal sizes to reuse GPU storage.
  function render(navigate=false){
    stop();
    if(!dialog.open||!proofs||document.hidden)return;
    const batch=revision;
    const proof=compare?original:selected;
    $('pan-hint').textContent=kind==='gallery'&&board.scrollHeight>board.clientHeight?
      'Drag to pan · Pinch to zoom':'Drag to pan · Scroll to zoom';
    const items=kind!=='gallery'?entries:entries.filter(({button})=>
      button.offsetTop+button.offsetHeight>=board.scrollTop&&button.offsetTop<=board.scrollTop+board.clientHeight);
    const moving=({state:s})=>{
      const p=machinePicture(s.model,s.color,s.choice);
      return s.choice.motion&&(p.effects?.grain||p.effects?.weave||p.sweep||p.pull||p.magnet||p.trail);
    };
    const big={state:proof,canvas:$('proof')};
    const jobs=[big,...items.sort((a,b)=>a.state.model.localeCompare(b.state.model)||a.state.mode.localeCompare(b.state.mode))];
    const live=jobs.filter(moving);
    const animate=$('live').checked&&!reduced.matches&&crt.focused;
    const cycle=(list)=>{
      const start=performance.now();
      const time=animate?(start/1000)%86400:0;
      let i=0;
      async function row(){
        try{
          if(batch!==revision||!dialog.open||document.hidden)return;
          const limit=navigate===true&&list===jobs?list.length:4;
          for(let n=0;n<limit&&i<list.length;n++,i++){
            const item=list[i];
            if(proofs.renderer.asset?.manifest.id!==item.state.model){
              await proofs.prepare(item.state.model);
              if(batch!==revision||!dialog.open)return;
            }
            proofs.draw(item.canvas,item.state,item.state.choice.motion?time:0,nav.view,
              item===big&&animate?(start-pulseStart)/1000:Infinity);
          }
          if(i<list.length)frame=requestAnimationFrame(row);
          else{
            if(list===jobs)nav.mark();
            board.dataset.ready='true';
            if(!crt.focused)return;
            if(animate&&start-pulseStart<2000)timer=setTimeout(()=>cycle([big]),33);
            else if(animate&&live.length)timer=setTimeout(()=>cycle(live),Math.max(33,140-(performance.now()-start)));
          }
        }catch(e){if(batch===revision)fail(e);}
      }
      frame=requestAnimationFrame(row);
    };
    board.dataset.ready='false';
    cycle(jobs);
  }
  function info(){
    const s=compare?original:selected,v=resolve(s);
    const gallery=kind==='gallery',editing=!!source;
    const resized=cells(v)!==cells(resolve(original));
    const switched=s.model!==original.model;
    const match=entries.find(e=>e.state===s||e.initial===s);
    const delta=kind==='discover'?changes(fixed(base),fixed(s)):[];
    $('model').textContent=compare?'Original':gallery?(match?.label??'Preview'):s===base?'Starting point':'Preview';
    const note=switched?machine(s.model):s.grid==='fit'?'Fit window':'';
    $('details').textContent=[size(v),note,...delta].filter(Boolean).join(' · ');
    $('message').textContent=compare?'':resized?'All tabs → '+cells(v):switched?'Switch to '+machine(s.model):'';
    $('original').setAttribute('aria-pressed',String(compare));
    $('original').textContent=compare?'Selection':'Original';
    $('apply').textContent=resized?'Apply & resize':switched?'Apply & switch':'Apply';
    $('delete').hidden=!gallery||!editing;
    $('update').hidden=!editing;
    for(const id of ['apply','new','update','delete','edit-theme'])$(id).disabled=compare;
    $('branch').disabled=compare||selected===base;
    $('back').disabled=!path.length;
    for(const e of entries)e.button.setAttribute('aria-pressed',String(e===match));
    inspect(s,kind,pair(),compare,reduced.matches);
    render();
  }
  function pick(state){
    if(narrow.matches&&!$('parameters').hidden){showFilters=false;filters(false);}
    selected=state;compare=false;pulseStart=-Infinity;
    info();
  }
  function galleryRows(){
    const items=libraryItems();
    return [{label:'Current',state:original},
      {label:'Machine default',state:{...original,...factory(original.model)}},
      ...items.map(theme=>({theme,label:theme.label,state:recall(theme,original)}))];
  }
  function matchPair(s,t){
    const same=(id)=>{
      if(id==='mode')return s.mode===t.mode;
      if(id==='grid')return cells(resolve(s))===cells(resolve(t));
      if(id==='color')return s.color===t.color;
      return customValue(asMix(s.choice),control(id))===customValue(asMix(t.choice),control(id));
    };
    return pair().every(same);
  }
  function rebuild(restore){
    const gallery=kind==='gallery',exploring=kind==='discover',matrix=kind==='compare';
    dialog.dataset.page=kind;
    $('axis').hidden=gallery;$('pair').hidden=$('pairs').hidden=!matrix;
    $('summary').hidden=$('branch').hidden=$('walk').hidden=!exploring;
    $('tabs').hidden=$('gallery').hidden=gallery;
    document.getElementById('explore-title').hidden=!gallery;
    filters(exploring&&showFilters);
    board.className=kind;
    $('refine').disabled=depth>=4||!pair().some(control);
    $('wide').disabled=!depth;
    for(const k of ['discover','compare'])$(k).setAttribute('aria-pressed',String(k===kind));
    for(const b of $('pairs').children)b.setAttribute('aria-pressed',b.dataset.pair===pair().join());
    for(const [a,b] of [[x,y],[y,x]])for(const o of a.options)o.disabled=o.value===b.value;
    const recycle=entries;
    board.replaceChildren();entries=[];
    board.style.gridTemplateColumns=board.style.gridTemplateRows='';
    const seedState=fixed(base);
    let list=[],side=3;
    if(gallery){
      list=galleryRows();
      if(restore!=null)selected=list[restore]?.state??original;
    }else if(exploring){
      const data=discover(seedState,seed,strength,allowed),total=data.items.length;
      side=Math.ceil(Math.sqrt(total));
      syncFilters();range.disabled=data.finite;
      $('shuffle').disabled=total<3;
      $('summary').textContent=total===1?
        !allowed.length?'Choose parameters in Vary to start exploring.':
        allowed.includes('snowHz')||allowed.includes('period')?'Snow speed needs Snow. Roll time needs Roll or Drift.':
        'Add a different phosphor or another parameter to vary.':
        data.finite?(total-1)+' alternatives · Range applies to effects':
        'Top left is the starting point · Numbers show how many settings changed';
      board.style.gridTemplateColumns='repeat('+side+',minmax(0,1fr))';
      board.style.gridTemplateRows='repeat('+Math.ceil(total/side)+',minmax(0,1fr))';
      list=data.items.map((s,i)=>{
        const diff=changes(seedState,s);
        if(!i)s=base;
        else if(base.grid==='fit'&&s.mode===base.mode&&s.grid===seedState.grid)s={...s,grid:'fit'};
        return {state:s,label:i?diff.join(' · '):'Starting point',count:i?String(diff.length):'Current'};
      });
      if(restore!=null)selected=list[restore]?.state??base;
    }else{
      const data=brackets(seedState,pair(),depth);
      side=data.x.length;
      board.style.gridTemplateColumns='max-content repeat('+side+',minmax(0,1fr))';
      board.style.gridTemplateRows='20px repeat('+data.y.length+',minmax(0,1fr))';
      board.append(label('↓ / →'),...data.x.map(label));
      data.y.forEach((vertical,row)=>data.x.forEach((horizontal,col)=>{
        const s=data.at(col,row);
        if(base.grid==='fit'&&!pair().some(k=>k==='mode'||k==='grid'))s.grid='fit';
        list.push({state:s,row:col===0?vertical:null,
          label:titles.get(x.value)+' '+horizontal+', '+titles.get(y.value)+' '+vertical,
          initial:matchPair(selected,s)?selected:null});
      }));
    }
    for(const [i,e] of list.entries()){
      if(e.row)board.append(label(e.row));
      const b=document.createElement('button'),canvas=recycle[i]?.canvas??document.createElement('canvas');
      b.className='tile';b.append(canvas);b.title=e.label;
      if(gallery){
        const caption=label(e.label);
        caption.className='caption';b.append(caption);
        if(e.theme?.layout){
          const tag=label((e.theme.machine?machine(e.theme.machine)+' · ':'')+cells(resolve(e.state)));
          tag.className='tag';b.append(tag);
          b.title+=' · '+tag.textContent;
        }
      }
      if(e.count)b.dataset.count=e.count;
      b.setAttribute('aria-label',b.title);
      b.onclick=()=>{if(gallery)source=e.theme;pick(e.state);};
      b.onkeydown=event=>{
        const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-side,ArrowDown:side}[event.key];
        if(!d)return;
        event.preventDefault();
        if(i%side===0&&d===-1||i%side===side-1&&d===1)return;
        const next=entries[i+d];
        if(next){next.button.focus();next.button.click();}
      };
      entries.push({...e,canvas,button:b});board.append(b);
    }
    info();
  }
  function tab(k,restore){
    if(k==='discover'){path.length=0;seed=roll();sliding=false;readPreferences();}
    base=selected;kind=k;depth=0;compare=false;
    board.scrollTop=0;
    $('inspector').scrollTop=0;
    rebuild(restore);
  }
  $('gallery').onclick=()=>{source=null;tab('gallery',0);};
  $('edit-theme').onclick=()=>tab('discover');
  for(const k of ['discover','compare'])$(k).onclick=()=>{if(k!==kind)tab(k);};
  board.onscroll=()=>{if(kind==='gallery')render();};
  function remember(){
    path.push({base,seed,strength,allowed,index:entries.findIndex(e=>e.state===selected)});
    if(path.length>32)path.shift();
  }
  function configure(ids){
    remember();
    allowed=[...boxes.keys()].filter(k=>ids.includes(k));
    storePreferences();
    selected=base;compare=false;message.textContent='';
    rebuild();
  }
  function advance(branch){
    remember();
    if(branch)base=selected;
    seed=roll();
    selected=base;compare=false;message.textContent='';
    rebuild();
  }
  $('branch').onclick=()=>advance(true);
  $('shuffle').onclick=()=>advance(false);
  range.oninput=()=>{
    if(!sliding)remember();
    sliding=true;
    strength=Number(range.value);
    compare=false;message.textContent='';
    rebuild(entries.findIndex(e=>e.state===selected));
  };
  range.onchange=()=>{sliding=false;storePreferences();};
  $('back').onclick=()=>{
    const step=path.pop();
    ({base,seed,strength,allowed}=step);
    storePreferences();compare=false;message.textContent='';
    rebuild(step.index);
  };
  for(const el of [x,y]){
    for(const [id,title] of titles)el.add(new Option(title,id));
    el.onchange=()=>tab('compare');
  }
  for(const [a,b] of pairs){
    const button=document.createElement('button');
    button.dataset.pair=[a,b].join();
    button.textContent=titles.get(a)+' × '+titles.get(b);
    button.onclick=()=>{x.value=a;y.value=b;tab('compare');};
    $('pairs').append(button);
  }
  x.value='mode';y.value='grid';
  $('wide').onclick=()=>tab('compare');
  $('refine').onclick=()=>{depth++;base=selected;compare=false;rebuild();};
  $('sample').oninput=$('live').onchange=render;
  $('original').onclick=()=>{compare=!compare;info();};
  $('cancel').onclick=$('close').onclick=close;
  const manage=$('manage'),include=$('include');
  function policy(){
    $('policy').textContent=include.checked?
      (source?.machine&&manage.dataset.action==='update'?machine(selected.model)+' · ':'')+
      size(resolve(selected))+(selected.grid==='fit'?' · Fit window':''):
      'Keep the current signal and text grid when applying this theme.';
  }
  include.onchange=policy;
  for(const action of ['new','update','delete'])$(action).onclick=()=>{
    manage.dataset.action=action;
    const creating=action==='new',remove=action==='delete';
    $('title').textContent=creating?'Save a new theme':remove?'Delete “'+source.label+'”?':'Update “'+source.label+'”';
    $('confirm').textContent=creating?'Save':remove?'Delete':'Update';
    $('error').textContent='';
    name.value=creating?'':source.label;
    name.disabled=name.hidden=$('scope').hidden=remove;
    include.checked=!!source?.layout||selected.mode!==original.mode||selected.grid!==original.grid;
    if(remove)$('policy').textContent='This removes the theme from the library in every window.';
    else policy();
    manage.showModal();
    if(remove)$('dismiss').focus();else name.select();
  };
  $('dismiss').onclick=()=>manage.close();
  $('save').onsubmit=e=>{
    e.preventDefault();
    const action=manage.dataset.action,list=libraryItems();
    const index=action==='new'?list.length:list.findIndex(t=>t.id===source.id);
    const error=text=>{$('error').textContent=text;};
    if(index<0||action!=='new'&&JSON.stringify(list[index])!==JSON.stringify(source))
      return error('This theme changed in another window. Reopen Themes or save a copy.');
    if(action==='delete')list.splice(index,1);
    else{
      const title=name.value.normalize().trim().replace(/\s+/g,' ');
      if(!title||['current','machine default'].includes(title.toLowerCase())||
         list.some((t,i)=>i!==index&&t.label.toLowerCase()===title.toLowerCase()))
        return error('Choose a unique theme name.');
      list[index]=themeFrom(selected,list[index]?.id??crypto.randomUUID(),title,include.checked,list[index]);
    }
    try{localStorage.setItem(library,JSON.stringify(list));}
    catch{return error('Unable to save themes. Check available storage.');}
    manage.close();crt.tune.refresh();
    const slot=action==='delete'?0:index+2;
    tab('gallery',slot);
    source=entries[slot].theme;
    entries[slot].button.scrollIntoView({block:'nearest'});
    entries[slot].button.focus({preventScroll:true});
    info();
  };
  $('apply').onclick=async()=>{
    const s=selected;
    close();
    await apply(s,original);
  };
  function close(){
    dialog.close();
    stop();nav.clear();
    const old=proofs;
    proofs=null;entries=[];path.length=0;board.replaceChildren();
    if(old)old.dispose();
    crt.resume();focus();
  }
  reduced.addEventListener('change',()=>{
    $('live').disabled=reduced.matches;
    if(reduced.matches)$('live').checked=false;
    if(dialog.open)info();
  });
  window.addEventListener('resize',()=>{if(dialog.open)info();});
  document.addEventListener('visibilitychange',render);
  window.addEventListener('blur',()=>{if(board.dataset.ready==='true')stop();});
  window.addEventListener('focus',render);
  window.addEventListener('storage',e=>{
    if(dialog.open&&kind==='gallery'&&!manage.open&&e.key===library){
      if(!source)rebuild();
      else $('message').textContent='Library changed · Reopen to refresh';
    }
  });
  return (start='gallery')=>{
    if(dialog.open)return;
    original=selected=structuredClone(current());
    source=null;showFilters=false;pulseStart=-Infinity;
    crt.pause();
    dialog.showModal();
    $('effects').open=false;
    $('live').disabled=reduced.matches;
    $('live').checked=!reduced.matches;
    try{
      nav.home();
      proofs=new Proofs(monaco,crt.themeFor);
      if(start==='layout'){x.value='mode';y.value='grid';}
      tab(start==='layout'?'compare':start);
      entries[0].button.focus({preventScroll:true});
    }catch(error){fail(error);}
  };
}
