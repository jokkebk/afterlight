import {checkEffects,EFFECT_PRESETS} from '../../lib/crt/index.mjs';

// Each stop is a distinct fault family. Values specify the strongest setting.
export const stops=[
  ['clean','Clean','Original picture',{}],
  ['raster','Raster','Fine lines and phosphor grain',{texture:.58,scan:.54,falloff:.44,bloom:.16}],
  ['grille','Grille','Vertical wires and RGB separation',{grille:.62,radius:8.4,convergence:.7,scan:.15,texture:.24}],
  ['bloom','Bloom','Soft highlights with a close halo',{soft:.28,bloom:.235,radius:7.6,falloff:.55,glass:.11,texture:.15}],
  ['echo','Echo','A short, faint reflection on bright edges',{echo:.115,ring:.014,radius:8.4,texture:.14}],
  ['trail','Afterglow','Fading traces of previous text',{trail:.23,bloom:.192,radius:9.05,scan:.22,texture:.25}],
  ['drift','Drift','A passing sweep pulls the image sideways',{sweep:.61,period:10.4,pull:3.3,magnet:.56,scan:.3,falloff:.52}],
  ['snow','Snow','Weak signal and static',{grain:.154,weave:.54,texture:.32,soft:.17,scan:.28}],
  ['roll','Roll','A bright sweep travels down the tube',{sweep:1,period:8.6,scan:.28,texture:.32}],
  ['worn','Worn out','A tired tube with occasional magnetic interference',{wear:1,bloom:.175,radius:8.4,falloff:.86,
    grain:.058,snowHz:24,scan:.4,grille:.32,weave:.42,convergence:.56,echo:.035,soft:.2,sweep:.48,period:11.6,pull:1.55,magnet:.85}]
].map(([id,label,description,values])=>({id,label,description,values}));
export const colors=['clean','green','amber','white','paper'];
export const machines={
  'terminal-74':['clean','clean',78],
  'aster-73':['amber','trail',56],
  'ibm-5153':['clean','grille',32],
  'commodore-1702':['clean','raster',55],
  'dec-vt100':['white','bloom',28],
  'adm-3a':['green','raster',66],
  'mac-128k':['paper','clean',50]
};
export const defaults={stop:'clean',amount:78,motion:true};
export const defaultSnowHz=8;

// Keep the preset as the source of untouched settings. An edit changes only
// the named parameter. The master strength is applied once, after mixing.
export const groups=[
  ['Tube',[
    ['grille','Grille',1],['convergence','Separation',1],['scan','Scanlines',.8],
    ['texture','Texture',1],['falloff','Vignette',1],['wear','Wear',1]
  ]],
  ['Light',[
    ['bloom','Bloom',.36],['soft','Soft focus',.6],['glass','Reflection',.35],
    ['echo','Echo',.22],['trail','Afterglow',.35]
  ]],
  ['Motion',[
    ['grain','Snow',.16],['snowHz','Snow speed',60,'Hz'],['sweep','Roll',1],
    ['period','Roll time',24,'s'],['pull','Drift',5],['magnet','Magnetism',1]
  ]]
].map(([title,items])=>[title,items.map(([id,label,scale,unit='%'])=>({
  id,label,unit,min:id==='period'?3:0,max:unit==='%'?100:scale,step:id==='period'?.1:1,
  factor:unit==='%'?scale/100:1
}))]);
export const controls=groups.flatMap(([,items])=>items);
const find=id=>stops.find(item=>item.id===id);
const bounded=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
export function settings(raw,presets=[]){
  const known=id=>find(id)??presets.find(p=>p.id===id);
  const stop=known(raw?.stop)?.id??defaults.stop;
  const amount=bounded(raw?.amount,0,100)?raw.amount:defaults.amount;
  const result={stop,amount,motion:typeof raw?.motion==='boolean'?raw.motion:true};
  if(bounded(raw?.snowHz,0,60))result.snowHz=raw.snowHz;
  const mix=raw?.custom;
  if(find(mix?.base)){
    const edits={};
    for(const {id,min,max,step} of controls){
      const x=mix.edits?.[id];
      if(Number.isFinite(x)&&x>=min&&x<=max)edits[id]=Math.round(x/step)*step;
    }
    result.custom={base:mix.base,amount:bounded(mix.amount,0,100)?mix.amount:amount,edits};
    if(raw.stop==='custom'){
      result.stop='custom';
      result.previous=known(raw.previous)?.id??mix.base;
    }
  }
  return result;
}
export function presetName(value,presets,except){
  if(typeof value!=='string')return '';
  const label=value.normalize().trim().replace(/\s+/g,' ');
  if(!label||label.length>36||/[\u0000-\u001f\u007f]/.test(label))return '';
  const taken=[...stops,{label:'Custom'},...presets];
  return taken.some(p=>(!except||p.id!==except)&&p.label.toLowerCase()===label.toLowerCase())?'':label;
}
export function savedPresets(raw){
  const presets=[];
  if(Array.isArray(raw))for(const item of raw){
    const id=item?.id;
    if(typeof id!=='string'||!/^user-[a-z0-9-]{1,48}$/.test(id)||presets.some(p=>p.id===id))continue;
    const label=presetName(item.label,presets);
    const {custom,motion}=settings(item);
    if(label&&custom)presets.push({id,label,custom,motion});
  }
  return presets;
}
export function startMix(choice,base=choice.stop){
  const edits={};
  if(base==='snow')edits.snowHz=choice.snowHz??defaultSnowHz;
  return {base,amount:choice.amount,edits};
}
// Give one family the lead. Keep the others quiet enough to read a prompt.
export function luckyMix(random=Math.random){
  const pick=(lo,hi)=>lo+Math.floor(random()*(hi-lo+1));
  const edits={scan:pick(8,38),grille:pick(0,30),texture:pick(11,46),wear:pick(7,53),
    convergence:pick(0,24),falloff:pick(8,45),glass:pick(7,29),bloom:pick(11,34),
    echo:pick(0,23),trail:pick(0,22),grain:pick(0,12),snowHz:pick(2,8)};
  const accent=[
    {grille:pick(44,76),convergence:pick(28,66)},
    {sweep:pick(52,88),period:pick(60,150)/10,pull:pick(8,31),magnet:pick(13,54)},
    {trail:pick(43,75),bloom:pick(38,57)},
    {grain:pick(26,48),scan:pick(38,60),soft:pick(6,20)},
    {echo:pick(40,71),wear:pick(62,95),magnet:pick(25,75)}
  ];
  return {base:'clean',amount:pick(64,90),edits:{...edits,...accent[pick(0,accent.length-1)]}};
}
const cleanOptics={bloom:.09,glass:.08,falloff:.12,wear:.24};
export function customValue(mix,control){
  const {id,factor}=control;
  if(mix.edits[id]!=null)return mix.edits[id];
  const base=find(mix.base).values;
  if(id==='snowHz')return base.snowHz??defaultSnowHz;
  if(id==='period')return base.period??8.6;
  return Math.round((base[id]??cleanOptics[id]??0)/factor);
}
function mixedValues(mix){
  const base=find(mix.base).values;
  const values={...base};
  for(const {id,factor} of controls){
    const value=mix.edits[id];
    if(value!=null)values[id]=value*factor;
  }
  if(mix.edits.echo!=null)values.ring=values.echo*.12;
  if(mix.edits.bloom!=null)values.radius??=8.4;
  if(mix.edits.grain!=null)values.weave=(values.weave??0)*values.grain/(base.grain||.16);
  if(values.grain)values.snowHz??=defaultSnowHz;
  if(values.sweep||values.pull||values.magnet)values.period??=8.6;
  return values;
}
export function picture(display,choice){
  const p={display,drive:1,spread:.24,beamScale:.75,transfer:'srgb',room:.82,bounce:1.55,
    exposure:1.18,power:true,indicators:true,transparent:true,...cleanOptics};
  const mix=choice.preset??(choice.stop==='custom'?choice.custom:null);
  const amount=mix?.amount??choice.amount;
  if(!amount)return p;
  const values=mix?mixedValues(mix):find(choice.stop)?.values;
  const fx={...EFFECT_PRESETS.off};
  for(const [key,value] of Object.entries(values??{})){
    const dest=Object.hasOwn(fx,key)?fx:p;
    const base=dest[key]??0;
    dest[key]=['radius','period','snowHz'].includes(key)?value:base+(value-base)*amount/100;
  }
  if(choice.stop==='snow')p.snowHz=choice.snowHz??defaultSnowHz;
  if(fx.texture||fx.grain||fx.weave)p.effects=checkEffects(fx);
  return p;
}

export function machinePicture(id,color,choice){
  const p=picture(color,choice);
  // Always use adjacent taps. A stride-two halo reveals a checkerboard
  // around isolated bright pixels once the loupe magnifies the tube.
  p.radius??=8.4;
  if(id==='mac-128k'){
    p.glass*=2.6;p.bounce*=.5;
  }
  return p;
}

export function cadence(p,expired=false){
  const field=p.sweep||p.pull;
  const hz=(p.effects?.grain||p.effects?.weave)?p.snowHz??24:0;
  // Keep the idle cost low for slow noise. Higher rates are opt-in.
  const noise=hz>24?hz:hz>8?16:hz?12:0;
  return Math.max(p.trail&&!expired?20:0,field?(hz?16:20):0,noise);
}
