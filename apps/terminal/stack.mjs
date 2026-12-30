import {deskSpace,fitMedia,artwork} from './media.mjs';

const element=id=>document.getElementById(id);
function describe(s){
  const flags=[s.active&&'Active',s.attention&&'Bell',s.unread&&'Unread output',
    s.mode==='exited'?'Exited':s.mode!=='live'?'Starting':''].filter(Boolean);
  return ['Tab '+s.key,s.name,s.title!==s.name&&s.title,...flags].filter(Boolean).join(' · ');
}
function mark(s){
  if(s.attention)return '!';
  if(s.mode==='exited')return '×';
  if(s.unread)return '◆';
  if(s.mode!=='live')return '…';
  return s.active?'▶':'';
}

// Project this window's existing tabs. A peek uses the same buttons as the desk.
export function sessionStack({current,shells,activate,rename,expose,busy}){
  const root=element('stack'),media=element('media'),spines=element('spines'),detail=element('stack-detail');
  const more=element('stack-more'),trigger=element('stack-trigger'),enabled=element('show-stack');
  const picture=document.querySelector('.picture'),viewport=document.querySelector('.viewport');
  const pressed=element('pressed'),title=element('current-title'),close=document.querySelector('.close-tab');
  let machine,desk,opened=false,pinned=false,list=false,frame,enter,leave,lastScroll=0,texture;
  function showPlate(size){
    if(texture?.src!==size.url){
      const image=texture=new Image();
      media.classList.add('loading');
      image.onload=()=>{if(texture===image)media.classList.remove('loading');};
      image.onerror=()=>{
        // Keep a working local picker if a browser asset fails to load.
        if(texture!==image)return;
        machine=null;list=opened;layout();
      };
      image.src=size.url;
    }
    media.style.setProperty('--plate','url("'+size.url+'")');
    media.style.setProperty('--atlas',size.atlas*size.width+'px');
    media.style.setProperty('--front',1.4*size.width+'px');
    pressed.hidden=!size.strip;
    if(size.strip)pressed.style.maskImage=size.strip;
  }
  try{enabled.checked=localStorage.getItem('afterlight.stacks')!=='off';}catch{}
  enabled.onchange=()=>{
    try{localStorage.setItem('afterlight.stacks',enabled.checked?'on':'off');}catch{}
    dismiss();layout();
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
  trigger.oncontextmenu=e=>{e.preventDefault();rename(current());};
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
    if(e.key==='F2'&&e.target.dataset.tabKey){
      rename(shells.get(Number(e.target.dataset.tabKey)));
      return true;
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
    let clicked;
    b.onclick=e=>{
      const s=shells.get(Number(b.dataset.tabKey));
      if(!s)return;
      if(e.detail===2&&clicked===s.key){rename(s);return;}
      clicked=s.key;
      // Switch immediately. Keep a transient picker under the mouse for
      // the second click, so it cannot land in the terminal underneath.
      const keep=opened&&e.detail===1&&e.pointerType!=='touch';
      activate(s,keep);
      if(keep){
        clearTimeout(leave);
        leave=setTimeout(dismiss,600);
      }
    };
    b.oncontextmenu=e=>{e.preventDefault();rename(shells.get(Number(b.dataset.tabKey)));};
    b.setAttribute('aria-keyshortcuts','F2');
    b.setAttribute('aria-description','Double-click, right-click or press F2 to rename');
    b.onpointerenter=b.onfocus=()=>showDetail(b);
    b.onpointerleave=()=>{if(!b.matches(':focus-visible'))detail.hidden=true;};
    b.onblur=()=>{detail.hidden=true;};
    spines.append(b);
    return b;
  }
  function render(){
    frame=0;
    const all=Array.from(shells.values(),s=>({
      key:s.key,name:s.name,title:s.title,numbered:s.numbered,automatic:s.automatic,mode:s.mode,active:s===current(),
      attention:s.attention,unread:s.unread
    }));
    const alert=all.some(s=>s.attention)?'!':all.some(s=>s.unread)?'◆':'';
    if(!all.length){root.hidden=true;spines.replaceChildren();element('stack-count').textContent='0';title.textContent='';return;}
    const active=all.find(s=>s.active);
    if(!active)return;
    element('stack-count').textContent=all.length+alert;
    title.textContent=active.name;
    trigger.dataset.tabKey=active.key;
    trigger.title=describe(active)+' · Session stack (⇧⌘J) · Right-click to rename';
    close.disabled=all.length===1;
    close.setAttribute('aria-label','Close tab '+active.key);
    trigger.setAttribute('aria-label',describe(active)+', '+all.length+(all.length===1?' session':' sessions')+' in this window'+
      (alert==='!'?', bell':alert?', unread output':'')+', show session stack');
    const view=viewport.getBoundingClientRect();
    desk=enabled.checked&&machine&&document.body.dataset.view==='desk'&&
      deskSpace(machine,picture.getBoundingClientRect(),view,!!desk,element('keyboard').classList.contains('pad'));
    viewport.style.setProperty('--stack-offset',(desk?.shift||0)+'px');
    root.hidden=!opened&&!desk;
    if(root.hidden)return;
    const id=machine?.id;
    let space=desk;
    const anchor=trigger.getBoundingClientRect();
    const top=Math.max(element('deck').getBoundingClientRect().bottom+7,view.top+6),available=innerHeight-top-16;
    if(opened&&!list){
      const touch=matchMedia('(pointer:coarse)').matches;
      const width=Math.min(touch?318:258,innerWidth-74);
      space=fitMedia(id,width,available-58);
      if(!space.max||width<140||(touch&&space.pitch<40))list=true;
    }
    const rows=list?all:all.slice(0,space.max);
    if(!rows.includes(active))rows[rows.length-1]=active;
    const hidden=all.filter(s=>!rows.includes(s));
    more.hidden=!hidden.length;
    more.textContent='+'+hidden.length+' more'+(hidden.some(s=>s.attention)?' · Bell':hidden.some(s=>s.unread)?' · Unread':'');
    const size=list?{width:Math.min(326,innerWidth-32)}:artwork(id,space,rows.length,rows.indexOf(active));
    root.className=list?'list':opened?'peek':'placed';
    root.dataset.model=id||'';
    const edge=list?14:Math.min(48,(innerWidth-size.width)/2);
    const x=opened?Math.max(edge,Math.min(innerWidth-size.width-edge,anchor.left+anchor.width/2-size.width/2)):desk.x;
    const y=opened?Math.min(top,innerHeight-100):desk.baseline-size.height;
    root.style.cssText=`left:${Math.round(x)}px;top:${Math.round(y)}px;width:${size.width}px;max-height:${Math.max(80,available)}px`;
    media.style.height=list?'auto':size.height+'px';
    if(!list)showPlate(size);
    // Preserve button identity and focus through OSC title and output changes.
    while(spines.children.length>rows.length)spines.lastChild.remove();
    rows.forEach((s,i)=>{
      const b=spines.children[i]||makeButton();
      b.dataset.tabKey=s.key;b.dataset.mark=mark(s);
      b.setAttribute('aria-current',String(s.active));
      b.setAttribute('aria-label',describe(s));
      b.children[0].textContent=String(s.key).padStart(2,'0');
      const printed=id==='dec-vt100'&&i+1===s.key;
      const label=b.children[1];
      label.classList.remove('wrapped');
      label.textContent=list?describe(s):s.numbered&&printed?s.automatic:s.name;
      b.children[0].hidden=printed||s.numbered||s.key>99;
      b.children[2].textContent=mark(s);
      if(list)b.removeAttribute('style');
      else{
        const {left,right,center}=size.labels[i];
        const gap=j=>Math.abs(center-(size.labels[j]?.center??(center+space.pitch)));
        const hit=Math.min(space.pitch,gap(i-1),gap(i+1));
        const font=Math.min(15,Math.max(11,Math.floor(hit*.485)));
        b.style.cssText=`top:${center-hit/2}px;height:${hit}px;padding-left:${left}px;padding-right:${right}px;font-size:${font}px`;
        // Keep short labels large. Try the index margin, then a smaller
        // single line. Only DEC's tall paper slips can fit two full lines.
        const overflow=()=>label.scrollWidth>label.clientWidth;
        if(!b.children[0].hidden&&overflow())b.children[0].hidden=true;
        if(overflow()){
          b.style.fontSize=Math.max(11,font-2)+'px';
          if(id==='dec-vt100'&&hit>=25.5&&overflow()){
            b.style.fontSize=Math.min(13,Math.floor(hit*.78)/2)+'px';
            label.classList.add('wrapped');
          }
        }
        if(b.matches(':focus,:hover'))showDetail(b);
      }
    });
    if(list)detail.hidden=true;
  }
  const observer=new ResizeObserver(layout);
  for(const el of [picture,viewport,element('deck')])observer.observe(el);
  return {layout,key,dismiss,machine(m){machine=m;desk=null;dismiss();}};
}
