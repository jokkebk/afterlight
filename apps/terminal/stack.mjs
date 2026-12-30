import {deskSpace,dimensions,paint} from './media.mjs';

const element=id=>document.getElementById(id);
function describe(s){
  const flags=[s.active&&'Active',s.attention&&'Bell',s.unread&&'Unread output',
    s.mode==='exited'?'Exited':s.mode!=='live'?'Starting':''].filter(Boolean);
  return ['Tab '+s.key,s.title,...flags].join(' · ');
}
function mark(s){
  if(s.attention)return '!';
  if(s.mode==='exited')return '×';
  if(s.unread)return '◆';
  if(s.mode!=='live')return '…';
  return s.active?'▶':'';
}

// Project this window's existing tabs. A peek uses the same buttons as the desk.
export function sessionStack({current,shells,activate,expose,busy}){
  const root=element('stack'),media=element('media'),spines=element('spines'),detail=element('stack-detail');
  const more=element('stack-more'),trigger=element('stack-trigger'),enabled=element('show-stack');
  const picture=document.querySelector('.picture'),viewport=document.querySelector('.viewport');
  let machine,desk,opened=false,pinned=false,list=false,frame,enter,leave,lastScroll=0,art;
  try{enabled.checked=localStorage.getItem('afterlight.stacks')!=='off';}catch{}
  enabled.onchange=()=>{
    try{localStorage.setItem('afterlight.stacks',enabled.checked?'on':'off');}catch{}
    art=null;dismiss();layout();
  };
  function layout(){
    if(!frame)frame=requestAnimationFrame(render);
  }
  function dismiss(){
    clearTimeout(enter);clearTimeout(leave);
    detail.hidden=true;
    if(!opened)return;
    opened=pinned=list=false;
    trigger.setAttribute('aria-expanded','false');
    document.body.classList.remove('peeking');
    layout();
  }
  function open(lock,plain=false){
    clearTimeout(leave);clearTimeout(enter);
    opened=true;pinned=lock;list=plain||!enabled.checked||!machine;
    trigger.setAttribute('aria-expanded','true');
    document.body.classList.add('peeking');
    expose();layout();
  }
  function focusSelected(){
    requestAnimationFrame(()=>spines.querySelector('[aria-current=true]')?.focus());
  }
  function exit(){
    dismiss();current().term.focus();
  }
  function depart(){
    clearTimeout(enter);clearTimeout(leave);
    if(!pinned)leave=setTimeout(()=>{
      if(!root.contains(document.activeElement)&&document.activeElement!==trigger)dismiss();
    },320);
  }
  trigger.onpointerenter=e=>{
    clearTimeout(leave);
    if(e.buttons||e.pointerType==='touch'||opened||busy()||Date.now()-lastScroll<350)return;
    enter=setTimeout(()=>{if(!busy()&&trigger.matches(':hover'))open(false);},190);
  };
  trigger.onfocus=()=>{if(trigger.matches(':focus-visible')&&!opened)open(false);};
  trigger.onclick=e=>{
    if(pinned){exit();return;}
    open(true);
    if(!e.detail)focusSelected();
    else current().term.focus();
  };
  trigger.onpointerleave=depart;
  trigger.onblur=()=>{if(!trigger.matches(':hover')&&!root.matches(':hover'))depart();};
  root.onpointerenter=()=>clearTimeout(leave);
  root.onpointerleave=()=>{if(!root.matches(':focus-within'))detail.hidden=true;depart();};
  root.addEventListener('focusout',()=>{if(!root.matches(':hover'))depart();});
  window.addEventListener('wheel',()=>{lastScroll=Date.now();clearTimeout(enter);},{passive:true});
  window.addEventListener('pointerdown',e=>{
    if(!root.contains(e.target)&&!trigger.contains(e.target))dismiss();
  },true);
  window.addEventListener('blur',dismiss);
  more.onclick=()=>{open(true,true);focusSelected();};

  function key(e){
    if(e.metaKey&&e.shiftKey&&e.code==='KeyJ'){
      if(opened&&pinned)exit();else{open(true);focusSelected();}
      return true;
    }
    const inside=root.contains(e.target)||trigger.contains(e.target);
    if(e.key==='Escape'&&(inside||opened)){
      const handle=inside||pinned;
      exit();
      return handle; // A passive hover must never eat the shell's Escape.
    }
    if(!inside){
      if(opened&&!['Meta','Shift','Alt','Control'].includes(e.key))dismiss();
      return false;
    }
    if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
      const buttons=[...root.querySelectorAll('button:not([hidden])')];
      const i=buttons.indexOf(e.target),n=buttons.length;
      const next=e.key==='Home'?0:e.key==='End'?n-1:i<0?0:(i+(e.key==='ArrowUp'?-1:1)+n)%n;
      buttons[next]?.focus();
      return true;
    }
    return false;
  }
  function showDetail(button){
    if(list)return;
    detail.textContent=button.getAttribute('aria-label');detail.hidden=false;
    const rect=root.getBoundingClientRect();
    detail.style.left=Math.max(8-rect.left,Math.min(innerWidth-rect.left-detail.offsetWidth-8,
      (rect.width-detail.offsetWidth)/2))+'px';
  }
  function makeButton(){
    const b=document.createElement('button');
    b.type='button';
    b.append(document.createElement('b'),document.createElement('span'),document.createElement('i'));
    b.onclick=()=>{const s=shells.get(Number(b.dataset.tabKey));if(s)activate(s);};
    b.onpointerenter=b.onfocus=()=>showDetail(b);
    b.onpointerleave=()=>{if(!b.matches(':focus-visible'))detail.hidden=true;};
    b.onblur=()=>{detail.hidden=true;};
    spines.append(b);
    return b;
  }
  function render(){
    frame=0;
    const all=Array.from(shells.values(),s=>({
      key:s.key,title:s.title?.trim()||'Shell',mode:s.mode,active:s===current(),
      attention:s.attention,unread:s.unread
    }));
    const alert=all.some(s=>s.attention)?'!':all.some(s=>s.unread)?'◆':'';
    trigger.lastElementChild.textContent=all.length+alert;
    trigger.setAttribute('aria-label',all.length+(all.length===1?' session':' sessions')+' in this window'+
      (alert==='!'?', bell':alert?', unread output':'')+', show session stack');
    const view=viewport.getBoundingClientRect();
    desk=enabled.checked&&machine&&document.body.dataset.view==='desk'&&
      deskSpace(machine,picture.getBoundingClientRect(),view,!!desk);
    root.hidden=!all.length||(!opened&&!desk);
    if(root.hidden)return;
    const id=machine?.id;
    let space=desk;
    const anchor=trigger.getBoundingClientRect();
    const top=Math.max(element('deck').getBoundingClientRect().bottom+7,view.top+6),available=innerHeight-top-16;
    if(opened&&!list){
      const width=Math.min(244,innerWidth-74),pitch=matchMedia('(pointer:coarse)').matches?46:32;
      const max=Math.min(6,Math.floor((available-94-dimensions(id,width,pitch,0).height)/pitch));
      if(max<1||width<140)list=true;
      space={width,pitch,max,vx:-width*.7,vy:-width*1.6,focal:width*6};
    }
    const rows=list?all:all.slice(0,space.max);
    if(!list&&!rows.some(s=>s.active))rows[rows.length-1]=all.find(s=>s.active);
    const hidden=all.filter(s=>!rows.includes(s));
    more.hidden=!hidden.length;
    more.textContent='+'+hidden.length+' more'+(hidden.some(s=>s.attention)?' · Bell':hidden.some(s=>s.unread)?' · Unread':'');
    const size=list?{width:Math.min(326,innerWidth-32)}:dimensions(id,space.width,space.pitch,rows.length);
    root.className=list?'list':opened?'peek':'placed';
    root.dataset.model=id||'';
    const x=opened?Math.max(14,Math.min(innerWidth-size.width-14,anchor.left+anchor.width/2-size.width/2)):desk.x;
    const y=opened?Math.min(top,innerHeight-100):desk.baseline-size.height;
    root.style.cssText=`left:${Math.round(x)}px;top:${Math.round(y)}px;width:${size.width}px;max-height:${Math.max(80,available)}px`;
    media.style.height=list?'auto':size.height+'px';
    if(!list){
      const geometry={...size,vx:space.vx,vy:space.vy,focal:space.focal};
      const signature=JSON.stringify([id,geometry,devicePixelRatio,rows.map(s=>[s.key,s.active])]);
      if(art?.signature!==signature)art={signature,insets:paint(media.firstElementChild,id,geometry,rows)};
    }
    // Preserve button identity and focus through OSC title and output changes.
    while(spines.children.length>rows.length)spines.lastChild.remove();
    const scale=size.width/180;
    rows.forEach((s,i)=>{
      const b=spines.children[i]||makeButton();
      b.dataset.tabKey=s.key;b.dataset.mark=mark(s);
      b.setAttribute('aria-current',String(s.active));
      b.setAttribute('aria-label',describe(s));
      b.children[0].textContent=String(s.key).padStart(2,'0');
      b.children[1].textContent=list?describe(s):s.title;
      b.children[2].textContent=mark(s);
      if(list)b.removeAttribute('style');
      else{
        const [num,left,right]=art.insets[i];
        b.style.cssText=`top:${size.top+size.pitch*i}px;height:${size.pitch}px;--num:${num*scale}px;--badge:${21*scale}px;padding-left:${left*scale}px;padding-right:${right*scale}px;font-size:${Math.max(11,Math.min(15,Math.round(size.pitch*.49)))}px`;
        if(b.matches(':focus,:hover'))showDetail(b);
      }
    });
    if(list)detail.hidden=true;
  }
  const observer=new ResizeObserver(layout);
  for(const el of [picture,viewport,element('deck')])observer.observe(el);
  return {layout,key,dismiss,machine(m){machine=m;desk=null;dismiss();}};
}
