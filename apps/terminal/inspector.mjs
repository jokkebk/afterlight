import {modes,video} from './video.mjs';
import {groups,colors,customValue} from './signal.mjs';
import {adjust,asMix,colorName,control} from './brackets.mjs';

const $=id=>document.getElementById(id);
const dimensions=(a,b)=>a+' × '+b;

export function inspector({select,pulse,resolve}){
  let current;
  const swatches=[],sliders=new Map();
  for(const color of colors){
    const button=document.createElement('button');
    button.dataset.color=color;
    const sample=document.createElement('i');
    sample.textContent='Aa';
    button.append(sample,colorName[color]);
    button.title=color==='clean'?'Full terminal colours':colorName[color];
    button.onclick=()=>select({...current,color});
    swatches.push(button);$('ex-colors').append(button);
  }

  function edit(choice){select({...current,choice});}
  const controls=$('ex-controls'),priority=$('ex-sliders');
  function slider(parent,c,action){
    const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
    const {id,label,min,max,step}=c;
    Object.assign(input,{id:'mix-'+id,min,max,step,type:'range'});
    input.setAttribute('aria-label',label);
    input.oninput=()=>action(+input.value);
    row.append(label,input,out);
    parent.append(row);
    sliders.set(id,{c,input,out,row,parent});
  }
  slider(controls,{id:'mix',min:0,max:100,step:1,label:'Effect mix',unit:'%'},amount=>{
    const choice={...current.choice,amount};
    if(choice.stop==='custom')choice.custom={...choice.custom,amount};
    edit(choice);
  });
  for(const [title,items] of groups){
    const box=document.createElement('fieldset');
    const legend=document.createElement('legend');
    legend.textContent=title;
    box.append(legend);controls.append(box);
    for(const c of items)slider(box,c,n=>edit(adjust(current.choice,{[c.id]:n})));
  }
  $('ex-motion').onchange=e=>edit({...current.choice,motion:e.target.checked});
  $('ex-pulse').onclick=pulse;

  function layout(s){
    const {model,mode,grid}=s;
    const v=resolve(s),original=video(model),auto=video(model,mode);
    const signal=$('video'),text=$('grid');
    signal.replaceChildren(...modes(model).map(m=>new Option(m.name+' · '+dimensions(m.width,m.height),m.id)));
    signal.add(new Option('Custom…','edit'));
    text.querySelector('[data-extra]')?.remove();
    text.options[0].text='Auto · '+dimensions(auto.cols,auto.rows);
    text.options[1].text='Original · '+dimensions(original.cols,original.rows);
    for(const [el,id,a,b] of [[signal,mode,v.width,v.height],[text,grid,v.cols,v.rows]]){
      el.value=id;
      if(!el.value){
        const o=new Option(dimensions(a,b),id);
        o.dataset.extra='';el.add(o);el.value=id;
      }
    }
    $('density-note').hidden=v.aw/v.cols>=original.aw/original.cols*.9&&v.ah/v.rows>=original.ah/original.rows*.9;
  }
  for(const [id,key,field] of [['video','mode','signal'],['grid','grid','grid']]){
    const el=$(id),custom=$('custom-'+id),a=$(field+'-w'),b=$(field+'-h');
    el.onchange=()=>{
      if(el.value!=='edit')return select({...current,[key]:el.value});
      const v=resolve(current);
      el.value=current[key];
      [a.value,b.value]=key==='grid'?[v.cols,v.rows]:[v.width,v.height];
      custom.hidden=false;a.select();
    };
    $('set-'+id).onclick=()=>{
      if(!a.reportValidity()||!b.reportValidity()||!a.value||!b.value)return;
      select({...current,[key]:a.valueAsNumber+'x'+b.valueAsNumber});
    };
    custom.onkeydown=e=>{if(e.key==='Enter')$('set-'+id).click();};
  }

  return (s,kind,pair,compare,reduced)=>{
    current=s;
    const gallery=kind==='gallery';
    $('ex-edit-theme').hidden=!gallery;
    $('ex-fine').hidden=gallery;
    $('ex-layout').hidden=kind!=='compare'||!pair.some(k=>k==='mode'||k==='grid');
    for(const id of ['ex-fine','ex-layout','ex-colors','ex-edit-theme'])$(id).inert=compare;
    for(const el of swatches)el.setAttribute('aria-pressed',el.dataset.color===s.color);
    if(gallery)return;
    $('custom-grid').hidden=$('custom-video').hidden=true;
    if(!$('ex-layout').hidden)layout(s);
    const mix=asMix(s.choice);
    const quick=kind==='discover'?['bloom','scan','grain']:pair.filter(control);
    // Keep an active range input in place throughout a drag.
    if(priority.dataset.ids!==quick.join(',')){
      for(const {row,parent} of sliders.values())parent.append(row);
      for(const id of quick)priority.append(sliders.get(id).row);
      priority.dataset.ids=quick.join(',');
    }
    for(const [id,{c,input,out}] of sliders){
      const value=id==='mix'?mix.amount:customValue(mix,c);
      input.value=value;
      input.disabled=id==='mix'&&s.choice.stop==='clean';
      out.textContent=Number(value.toFixed(1))+c.unit;
    }
    $('ex-motion').checked=s.choice.motion&&!reduced;
    $('ex-motion').disabled=reduced;
    $('ex-pulse').disabled=!$('ex-motion').checked;
  };
}
