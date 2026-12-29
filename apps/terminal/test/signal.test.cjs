const test=require('node:test');
const assert=require('node:assert/strict');

test('lucky rolls make bounded, savable pictures in every colour',async()=>{
  const {picture,luckyMix,colors,settings,controls}=await import('../signal.mjs');
  const accents=new Set();
  for(let i=0;i<100;i++){
    const custom=luckyMix(()=>i/100);
    const choice=settings({stop:'custom',custom});
    for(const c of controls){
      const x=custom.edits[c.id];
      if(x!=null)assert.ok(Math.abs(choice.custom.edits[c.id]-x)<1e-6);
    }
    for(const c of colors)assert.equal(picture(c,choice).display,c);
    accents.add(['grille','sweep','trail','grain','echo'].find(k=>custom.edits[k]>=26&&
      (k!=='grille'||custom.edits[k]>=44)));
  }
  assert.equal(accents.size,5);
});

test('each colour supports every stop and a true zero position',async()=>{
  const {stops,colors,defaults,picture,cadence}=await import('../signal.mjs');
  const {checkEffects}=await import('../../../lib/crt/index.mjs');
  assert.equal(new Set(stops.map(x=>x.id)).size,10);
  for(const display of colors){
    const clean=picture(display,defaults),seen=new Set();
    for(const {id:stop} of stops){
      assert.deepEqual(picture(display,{stop,amount:0}),clean);
      for(const amount of [1,25,50,78,100]){
        const p=picture(display,{stop,amount});
        if(p.effects)assert.deepEqual(checkEffects(p.effects),p.effects);
        assert.equal(p.display,display);
        assert.ok(cadence(p)<=20);
        for(const value of Object.values(p))if(typeof value==='number')assert.ok(Number.isFinite(value));
        if(amount===100)seen.add(JSON.stringify(p));
      }
    }
    assert.equal(seen.size,stops.length);
    assert.equal(cadence(clean),0);
  }
});
test('corrupt local preferences fall back to bounded controls',async()=>{
  const {settings,defaults}=await import('../signal.mjs');
  for(const value of [null,undefined,{},'echo',{stop:'__proto__',amount:Infinity,motion:0},
    {stop:'other',amount:-1},{amount:101},{amount:'5'},{amount:.3}]){
    assert.deepEqual(settings(value),defaults);
  }
  const valid={stop:'echo',amount:0,motion:false};
  assert.deepEqual(settings(valid),valid);
});
test('integrated 3×3 spot retains energy and the two live bands cover all input levels',async()=>{
  const {picture,defaults,colors}=await import('../signal.mjs');
  const {kernels}=await import('../beam.mjs');
  for(const color of colors){
    const p=picture(color,defaults);
    for(const [a,b,c,d] of kernels(p)){
      assert.ok(Math.abs(a+2*b+2*c+4*d-1)<.00001);
      assert.ok([a,b,c,d].every(x=>x>=0));
    }
    for(let i=0;i<256;i++){
      const q=4*(i/255)*p.spread;
      assert.ok(q<1);
      assert.equal([2,3,4].reduce((sum,n)=>sum+Math.max(0,1-Math.abs(q-n)),0),0);
    }
    for(const patch of [{spread:.5},{drive:.5},{beamScale:1},{transfer:'power'},{display:'rgb'}]){
      assert.equal(kernels({...p,...patch}),undefined);
    }
  }
});

test('soft halos cover every tap, conserve energy and narrow the old trace by 20%',async()=>{
  const {haloWeights}=await import('../../../lib/crt/cabinets/gpu.mjs');
  const {picture}=await import('../signal.mjs');
  for(const stop of ['bloom','grille','echo','worn','trail']){
    const p=picture('green',{stop,amount:100});
    const taps=haloWeights(p.radius);
    assert.ok(taps.every((w,i)=>w>0&&(!i||w<taps[i-1])));
    assert.ok(Math.abs(2*taps.reduce((s,x)=>s+x)-taps[0]-1)<1e-6);
    if(stop==='trail'){
      const sigma=Math.sqrt(2*taps.reduce((a,w,i)=>a+w*(4*i)**2,0));
      assert.ok(Math.abs(sigma/(8*Math.sqrt(2))-.8)<.01);
      assert.equal(p.bloom,.24*.8);
      assert.equal(p.trail,.23);
    }
  }
});

test('sweep is periodic and magnetic disturbances have short, reproducible windows',async()=>{
  const {picture}=await import('../signal.mjs');
  const {fieldAt,pulseSeconds}=await import('../beam.mjs');
  for(const stop of ['roll','drift','worn']){
    const p=picture('amber',{stop,amount:78});
    const phase=t=>fieldAt(p,t)[0],ring=t=>fieldAt(p,t)[2];
    assert.ok(phase(1)<phase(2));
    assert.ok(Math.abs(phase(0)-phase(p.period))<1e-6);
    assert.ok(phase(.87*p.period)>.95&&phase(.89*p.period)<.05);
    assert.equal(ring(0),0);
    assert.ok(fieldAt(p,0,.12)[2]>.75);
    assert.equal(fieldAt(p,0,pulseSeconds)[2],0);
    const times=[];
    for(let i=0;i<4;i++){
      const values=Array.from({length:340},(_,j)=>Math.abs(ring(i*17+j/20)));
      const active=values.filter(x=>x>0);
      if(stop==='roll')assert.equal(active.length,0);
      else {
        assert.ok(active.length>30&&active.length<=40);
        times.push(values.findIndex(x=>x>0));
      }
    }
    if(stop!=='roll')assert.ok(new Set(times).size>1);
  }
});

test('Custom starts with exactly the selected preset and survives a round trip through storage',async()=>{
  const {picture,colors,stops,startMix,settings}=await import('../signal.mjs');
  for(const display of colors)for(const {id:stop} of stops){
    const original={stop,amount:67,motion:true};
    const copy={...original,stop:'custom',previous:stop,custom:startMix(original)};
    assert.deepEqual(picture(display,copy),picture(display,original),display+'/'+stop);
    assert.deepEqual(settings(JSON.parse(JSON.stringify(copy))),copy);
  }
  const dirty={stop:'custom',custom:{base:'snow',amount:-42,edits:{
    snowHz:999,echo:-1,period:0,texture:'55',grain:NaN,weave:999,trail:43
  }}};
  assert.deepEqual(settings(dirty).custom,{base:'snow',amount:78,edits:{trail:43}});
  assert.equal(settings({stop:'custom',custom:{base:'bad'}}).stop,'clean');
});

test('named presets keep stable identities and render the original mix on every phosphor',async()=>{
  const {picture,colors,presetName,savedPresets,settings}=await import('../signal.mjs');
  const custom={base:'grille',amount:83,edits:{grain:41,snowHz:4,echo:58}};
  const entry={id:'user-1',label:'Yövalo',custom,motion:false};
  const other={...entry,id:'user-2',label:'Night shift'};
  const entries=savedPresets([null,{},entry,entry,{...other,id:'roll'},
    {...other,label:'yövalo'},{...other,custom:{base:'bad'}},other]);
  assert.deepEqual(entries,[entry,other]);
  assert.deepEqual(savedPresets({}),[]);
  for(const name of ['  ','clean',' Custom ','YÖVALO','Yo\u0308valo','x'.repeat(37)]){
    assert.equal(presetName(name,entries),'');
  }
  assert.equal(presetName('  Night   shift ',entries,other.id),other.label);
  const state={stop:entry.id,amount:32,motion:true,custom:{base:'snow',amount:65,edits:{}}};
  const choice=settings(JSON.parse(JSON.stringify(state)),entries);
  assert.deepEqual(choice,state);
  assert.equal(settings(state,[]).stop,'clean');
  assert.equal(settings({...state,stop:'custom',previous:entry.id},entries).previous,entry.id);
  for(const display of colors){
    assert.deepEqual(picture(display,{...choice,preset:entries[0].custom}),picture(display,{stop:'custom',custom}));
  }
  custom.edits.grain=0;
  assert.equal(entries[0].custom.edits.grain,41);
});

test('all custom controls are bounded and combine safely, including frozen snow and a moving sweep',async()=>{
  const {picture,controls,cadence,settings}=await import('../signal.mjs');
  const custom={base:'clean',amount:100,edits:{grain:50,snowHz:0}};
  const view=()=>picture('green',settings({stop:'custom',custom}));
  assert.equal(cadence(view()),0);
  custom.edits.sweep=33;
  assert.equal(cadence(view()),20);
  assert.equal(view().snowHz,0);
  custom.edits.snowHz=60;
  assert.equal(cadence(view()),60);
  for(const c of controls)custom.edits[c.id]=c.max;
  const full=view();
  assert.equal(full.effects.grain,.16);
  assert.equal(full.grille,1);
  assert.equal(full.period,24);
  assert.ok(full.echo>picture('green',{stop:'echo',amount:100}).echo);
  assert.ok(full.trail>0&&full.sweep>0&&full.magnet>0);
  for(const c of controls)custom.edits[c.id]=c.min;
  assert.equal(cadence(view()),0);
});
