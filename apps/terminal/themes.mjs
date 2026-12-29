import {machines,colors,savedPresets,settings} from './signal.mjs';
import {bookmarks} from './brackets.mjs';
import {video} from './video.mjs';

export const library='afterlight.themes.v1';
export const tuningKey=id=>'afterlight.tuning.v1'+(id==='terminal-74'?'':'.'+id);
export function read(key){
  try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
}

export function factory(model){
  const [color,stop,amount]=machines[model];
  return {color,choice:{stop,amount,motion:true}};
}
const starters=[
  ['Amber dusk','amber','bloom',68],['Terminal green','green','raster',70],
  ['Full colour','clean','grille',38],['Slow roll','white','roll',52],
  ['Green haze','green','trail',75],['Copper wire','amber','echo',64],
  ['Night shift','clean','worn',46]
];
export function restoreChoice(raw,presets){
  const preset=presets.find(p=>p.id===raw?.stop);
  if(preset)return settings({...preset,stop:'custom',amount:preset.custom.amount});
  return settings(raw);
}
export function legacyPresets(get=read){return savedPresets(get('afterlight.presets.v1'));}

// Old bookmarks specified a cabinet. A named mix was portable across
// phosphors. Preserve both behaviours, without editing the legacy stores.
export function migrate(get=read){
  const list=bookmarks(get('afterlight.bookmarks.v1')).map(({id,label,model,mode,grid,color,choice})=>
    ({id:'bookmark-'+id,label,color,choice,machine:model,layout:{model,mode,grid}}));
  function add(entry){
    const stem=entry.label;
    for(let i=2;list.some(t=>t.label.toLowerCase()===entry.label.toLowerCase());i++)
      entry.label=stem.slice(0,43)+' ('+i+')';
    list.push(entry);
  }
  const presets=legacyPresets(get);
  for(const item of presets)add({id:item.id,label:item.label,choice:restoreChoice({stop:item.id},presets)});
  for(const model in machines){
    const saved=get(tuningKey(model));
    for(const color of colors){
      const choice=settings({...saved?.[color],stop:'custom'});
      if(choice.stop==='custom')add({id:'mix-'+model+'-'+color,label:model+' · '+(color==='clean'?'colour':color),color,choice});
    }
  }
  starters.forEach(([label,color,stop,amount])=>add({id:'starter-'+stop,label,color,choice:settings({stop,amount})}));
  return list;
}
export function themes(get=read){
  const data=get(library);
  if(!Array.isArray(data))return migrate(get);
  const items=[];
  for(const raw of data){
    if(!raw?.label||typeof raw.label!=='string'||typeof raw.id!=='string')continue;
    const {id,label,color,machine,layout}=raw;
    const t={id,label:label.slice(0,48),choice:settings(raw.choice)};
    if(colors.includes(color))t.color=color;
    if(Object.hasOwn(machines,machine))t.machine=machine;
    if(layout&&Object.hasOwn(machines,layout.model)){
      const v=video(layout.model,layout.mode,layout.grid);
      t.layout={model:v.model,mode:v.id,grid:layout.grid==='fit'?'fit':v.grid};
    }
    items.push(t);
  }
  return items;
}

export function libraryItems(){
  const items=themes();
  if(read(library)==null){
    try{localStorage.setItem(library,JSON.stringify(items));}catch{}
  }
  return items;
}

// Keep named signal and grid policies on the originating cabinet. On
// another cabinet translate them to the same pixel and character counts.
export function recall(t,current){
  const model=t.machine??current.model;
  let {mode,grid}=current;
  if(t.layout){
    ({mode,grid}=t.layout);
    if(model!==t.layout.model){
      const v=video(t.layout.model,mode,grid);
      mode=v.width+'x'+v.height;
      if(grid!=='fit')grid=v.cols+'x'+v.rows;
    }
  }
  return {model,mode,grid,color:t.color??current.color,choice:t.choice};
}
export function themeFrom(s,id,label,include,previous){
  const {color,choice,model,mode,grid}=s;
  const item={id,label,color,choice:settings(choice)};
  if(include){
    item.layout={model,mode,grid};
    if(previous?.machine)item.machine=model;
  }
  return item;
}
