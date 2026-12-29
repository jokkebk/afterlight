import {groups,controls,customValue,startMix,settings,colors,machines} from './signal.mjs';
import {video,modes,grids} from './video.mjs';

export const axes=controls;
export const control=id=>axes.find(c=>c.id===id);
export function asMix(choice){
  if(choice.stop==='custom')return choice.custom;
  return startMix(choice);
}
// Centre the range on an existing mix where possible, keeping four different
// stops near either end of the slider. Round in ticks, including roll time.
export function steps(c,centre,depth){
  const {min,max,step}=c;
  const count=Math.round((max-min)/step);
  if(!depth)return [min,+(min+Math.round(count/3)*step).toFixed(1),+(max-Math.round(count/3)*step).toFixed(1),max];
  const gap=Math.max(1,Math.floor(count/(3*2**depth)));
  const first=Math.max(0,Math.min(count-3*gap,Math.round((centre-min)/step-gap*1.5)));
  return Array.from({length:4},(_,i)=>+(min+step*(first+i*gap)).toFixed(1));
}
export function brackets(state,pair,depth=0){
  const {model,choice}=state;
  const [a,b]=pair??['mode','grid'];
  const mix=asMix(choice),signals=modes(model).slice(0,4);
  function values(id){
    if(id==='mode')return signals.map(m=>[m.id,m.width+' × '+m.height]);
    if(id==='grid')return signals.map(m=>[gridSize(m),m.cols+' × '+m.rows]);
    if(id==='color')return colors.map(k=>[k,colorName[k]]);
    const c=control(id);
    return steps(c,customValue(mix,c),depth).map(n=>[n,n+c.unit]);
  }
  const xs=values(a),ys=values(b);
  return {x:xs.map(p=>p[1]),y:ys.map(p=>p[1]),at:(x,y)=>{
    const params={[a]:xs[x][0],[b]:ys[y][0]};
    const {mode,grid,color,...edits}=params;
    const next={...state};
    if(color)next.color=color;
    if(mode){
      next.mode=mode;
      next.grid=gridSize(actual(state));
    }
    if(grid)next.grid=mode&&grid===gridSize(video(model,mode))?'auto':grid;
    if(Object.keys(edits).length)next.choice=adjust(choice,edits);
    return next;
  }};
}
export function adjust(choice,patch){
  const mix=baseline(choice);
  const amount=choice.stop==='clean'?100:mix.amount;
  const edits={...mix.edits,...patch};
  if(patch.snowHz!=null&&patch.grain==null&&!customValue(mix,control('grain')))edits.grain=55;
  if(patch.period!=null&&patch.sweep==null&&!customValue(mix,control('sweep'))&&!customValue(mix,control('pull')))edits.sweep=75;
  return {stop:'custom',motion:choice.motion,amount,previous:mix.base,custom:{...mix,amount,edits}};
}
// Phosphor is one dimension with a user-curated list of possible values.
// Resolutions and grids are independent even when the current grid follows
// the signal. Compare their actual sizes, since several modes share a grid.
export const defaultPool=['grille','convergence','scan','texture','bloom','soft','echo','trail','grain','sweep','pull'];
export const colorName={clean:'Colour',green:'Green',amber:'Amber',white:'White',paper:'Paper'};
export const pools=[
  ['Phosphor',colors.map(id=>({id:'color-'+id,label:colorName[id]}))],
  ['Resolution',[{id:'mode',label:'Video signal'},{id:'grid',label:'Terminal grid'}]],
  ...groups
];
const dimensions=(x,y)=>x+'x'+y;
const gridSize=v=>dimensions(v.cols,v.rows);
const signalSize=v=>dimensions(v.width,v.height);
const actual=s=>video(s.model,s.mode,s.grid);
const controlById=new Map(controls.map(c=>[c.id,c]));
// Traverse the 5 × 5 board from the inside out, one L-shaped ring at a time.
const rings=Array.from({length:24},(_,i)=>i+1).map(slot=>
  ({slot,count:Math.max(slot%5,Math.floor(slot/5))})).sort((a,b)=>a.count-b.count);

function randomStream(seed){
  let n=seed|0||0x92d68ca2;
  return ()=>{
    n^=n<<13;n^=n>>>17;n^=n<<5;
    return (n>>>0)/4294967296;
  };
}
function shuffled(list,random){
  const copy=[...list];
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}

// A disabled master has the same optical baseline as Clean. Starting with
// the dormant mix at 100% would silently enable unrelated settings.
function baseline(choice){
  const mix=asMix(choice);
  return mix.amount?mix:{base:'clean',amount:100,edits:{}};
}
export function discover(state,seed,strength=55,allowed=defaultPool){
  const ref=actual(state),list=modes(state.model),mix=baseline(state.choice);
  const allow=new Set(allowed),random=randomStream(seed);
  const sizes=[...new Set([...list.map(gridSize),...Object.values(grids).map(g=>dimensions(...g))])];
  const options={
    color:colors.filter(id=>allow.has('color-'+id)&&id!==state.color),
    mode:allow.has('mode')?list.filter(m=>signalSize(m)!==signalSize(ref)).map(m=>m.id):[],
    grid:allow.has('grid')?sizes.filter(g=>g!==gridSize(ref)):[]
  };
  const enabled=controls.filter(c=>allow.has(c.id));
  const values=Object.fromEntries(controls.map(c=>[c.id,customValue(mix,c)]));
  const available=(ids,edits={})=>enabled.filter(c=>{
    if(ids.includes(c.id))return false;
    if(c.id==='snowHz')return edits.grain??values.grain;
    if(c.id==='period')return (edits.sweep??values.sweep)||(edits.pull??values.pull);
    return true;
  });
  const discrete=Object.keys(options).filter(k=>options[k].length);
  function variant(picks,edits){
    const mode=picks.mode??state.mode;
    const grid=picks.grid??(picks.mode?gridSize(ref):state.grid);
    const choice=state.choice;
    const next={model:state.model,color:picks.color??state.color,mode,grid,choice};
    if(Object.keys(edits).length){
      const amount=mix.base==='clean'&&choice.stop!=='custom'?100:mix.amount;
      next.choice={stop:'custom',amount,previous:mix.base,motion:choice.motion,
        custom:{...mix,amount,edits:{...mix.edits,...edits}}};
    }
    return next;
  }

  const cells=Array(25).fill(null);
  cells[0]=state;
  // With only discrete parameters there may be just one or two legal
  // neighbours. Keep the compact layout in order of complexity. On a
  // full board prefer the requested ring count, then the closest available.
  if(!available([]).length){
    let picks=[{}];
    for(const key of discrete)picks=picks.flatMap(prev=>[prev,...options[key].map(v=>({...prev,[key]:v}))]);
    const remaining=shuffled(picks.slice(1),random);
    const size=p=>Object.keys(p).length;
    if(remaining.length<24){
      remaining.sort((a,b)=>size(a)-size(b));
      return {items:[state,...remaining.map(p=>variant(p,{}))],finite:true};
    }
    for(const {slot,count} of rings){
      const closest=remaining.reduce((a,b)=>Math.abs(size(a)-count)<=Math.abs(size(b)-count)?a:b);
      remaining.splice(remaining.indexOf(closest),1);
      cells[slot]=variant(closest,{});
    }
    return {items:cells,finite:true};
  }

  const seen=new Set(),first=shuffled([...discrete,...available([]).map(c=>c.id)],random);
  // Try three different single controls first. Separate streams per tile
  // keep the other tiles stable when a small range forces a duplicate retry.
  function candidate(count,stream,preferred){
    const ids=[],picks={},edits={};
    for(let i=0;i<count;i++){
      const possible=[...discrete.filter(k=>!ids.includes(k)),...available(ids,edits).map(c=>c.id)];
      if(!possible.length)break;
      const id=preferred??possible[Math.floor(stream()*possible.length)];
      ids.push(id);
      if(options[id]){
        picks[id]=options[id][Math.floor(stream()*options[id].length)];
        continue;
      }
      const c=controlById.get(id),start=values[id];
      const up=stream()<.5;
      const sign=start<=c.min?1:start>=c.max?-1:up?1:-1;
      const room=sign>0?c.max-start:start-c.min;
      const span=Math.min(room,(c.max-c.min)*strength/100);
      const ticks=Math.max(1,Math.round((.23+.77*stream())*span/c.step));
      edits[id]=Math.max(c.min,Math.min(c.max,Math.round(start/c.step+sign*ticks)*c.step));
    }
    const key=JSON.stringify(Object.entries({...picks,...edits}).sort());
    if(seen.has(key))return;
    seen.add(key);
    return variant(picks,edits);
  }
  for(const {slot,count} of rings){
    const stream=randomStream(Math.floor(random()*4294967296));
    for(let attempt=0;attempt<48&&!cells[slot];attempt++)
      cells[slot]=candidate(count,stream,count===1&&attempt===0?first.pop():undefined);
  }
  return {items:cells.filter(Boolean),finite:false};
}
export function changes(base,state){
  if(state===base)return [];
  const a=actual(base),b=actual(state),lines=[];
  if(state.color!==base.color)lines.push('Phosphor → '+colorName[state.color]);
  if(signalSize(a)!==signalSize(b))lines.push('Signal → '+b.width+' × '+b.height);
  if(gridSize(a)!==gridSize(b))lines.push('Grid → '+b.cols+' × '+b.rows);
  const from=baseline(base.choice),to=asMix(state.choice);
  for(const c of controls){
    const prev=customValue(from,c),value=customValue(to,c);
    if(value!==prev)lines.push(c.label+(value>prev?' ↑ ':' ↓ ')+Number(value.toFixed(1))+c.unit);
  }
  return lines;
}
export function bookmarks(raw){
  if(!Array.isArray(raw))return [];
  const out=[];
  for(const entry of raw){
    if(!entry||!Object.hasOwn(machines,entry.model)||!colors.includes(entry.color)||
       typeof entry.label!=='string'||!entry.label.trim()||typeof entry.id!=='string')continue;
    const v=video(entry.model,entry.mode,entry.grid);
    out.push({id:entry.id,label:entry.label.slice(0,48),model:v.model,mode:v.id,
      grid:v.grid,color:entry.color,choice:settings(entry.choice)});
  }
  return out;
}
