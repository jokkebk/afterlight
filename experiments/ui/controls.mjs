// Shared accessible controls for the studio and reading room.
export function choices(root=document){
 for(const select of root.querySelectorAll('select[data-choices]')){
  const group=document.createElement('div');group.className='choices';group.setAttribute('role','group');group.setAttribute('aria-label',select.getAttribute('aria-label')||select.closest('label')?.childNodes[0]?.textContent.trim()||select.id);
  const sync=()=>{group.querySelectorAll('button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.value===select.value);b.disabled=select.disabled;});};
  for(const option of select.options){const b=document.createElement('button');b.type='button';b.textContent=option.textContent;b.dataset.value=option.value;b.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));sync();};group.append(b);}
  select.hidden=true;select.after(group);select.addEventListener('change',sync);select.addEventListener('sync',sync);sync();
 }
}
export function drawer(){
 const panel=document.getElementById('tweaks'),trigger=document.getElementById('reveal'),pin=document.getElementById('pin');let timer,pinned=false,keyboard=false,dragging=false;
 function show(value){clearTimeout(timer);panel.inert=!value;panel.classList.toggle('open',value);trigger.setAttribute('aria-expanded',value);}
 const defer=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!pinned&&!panel.matches(':hover')&&!(keyboard&&(panel.contains(document.activeElement)||document.activeElement===trigger))&&!dragging)show(false);},450);};
 document.addEventListener('keydown',()=>{keyboard=true;});document.addEventListener('pointerdown',()=>{keyboard=false;dragging=true;});document.addEventListener('pointerup',()=>{dragging=false;defer();});
 trigger.onclick=()=>{trigger.focus();show(true);panel.querySelector('button')?.focus();};
 trigger.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show(true);});trigger.addEventListener('pointerleave',defer);trigger.addEventListener('focusout',defer);
 panel.addEventListener('pointerenter',()=>clearTimeout(timer));panel.addEventListener('pointerleave',defer);panel.addEventListener('focusout',defer);
 pin.onclick=()=>{pinned=!pinned;pin.setAttribute('aria-pressed',pinned);pin.textContent=pinned?'Unpin':'Pin open';};
 document.getElementById('close-panel').onclick=()=>{pinned=false;pin.setAttribute('aria-pressed',false);pin.textContent='Pin open';show(false);trigger.focus();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.classList.contains('open')){show(false);trigger.focus();}});
 show(false);
}
