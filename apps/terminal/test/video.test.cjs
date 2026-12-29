const assert=require('node:assert/strict');
const test=require('node:test');
const mac='mac-128k',monaco=require('../monaco.cjs');
const paper={foreground:'#101114',background:'#c4c4c1'};
const original={model:mac,mode:'1',grid:'auto',color:'paper',choice:{stop:'clean',amount:52,motion:false}};
test('Discover preserves the current tile and varies 1, 2, 3 and 4 distinct controls in successive rings',async()=>{
  const {discover,bookmarks,changes,pools}=await import('../brackets.mjs');
  const {controls,stops}=await import('../signal.mjs');
  const all=pools.flatMap(([,items])=>items.map(c=>c.id));
  for(const stop of [...stops.map(s=>s.id),'custom']){
    const choice={...original.choice,stop};
    if(stop==='custom')choice.custom={base:'worn',amount:83,edits:{scan:100,echo:0,period:3}};
    const state={...original,choice,id:'saved',label:'Original'};
    const before=structuredClone(state);
    for(const strength of [1,55,100])for(const pool of [undefined,all]){
      const {items}=discover(state,1984,strength,pool);
      assert.equal(items[0],state);
      assert.deepEqual(items,discover(state,1984,strength,pool).items);
      assert.equal(new Set(items.map(s=>JSON.stringify(s))).size,25);
      for(const [i,s] of items.entries()){
        assert.equal(changes(state,s).length,Math.max(i%5,Math.floor(i/5)));
        if(!i)continue;
        assert.equal(s.choice.motion,false);
        assert.equal(s.id,undefined);
        const [saved]=bookmarks([{...s,id:'bookmark',label:'Study'}]);
        if(s.choice.stop==='custom')assert.deepEqual(saved.choice.custom,s.choice.custom);
        assert.equal(saved.mode,s.mode);
        assert.equal(saved.grid,s.grid);
        assert.equal(saved.color,s.color);
        for(const [key,value] of Object.entries(s.choice.custom?.edits??{})){
          const c=controls.find(c=>c.id===key);
          assert.ok(value>=c.min&&value<=c.max);
        }
      }
    }
    assert.deepEqual(state,before);
  }
});
test('Phosphor, signal and grid can each be locked independently, including Follow signal',async()=>{
  const {discover,changes}=await import('../brackets.mjs');
  const {video,signals}=await import('../video.mjs');
  for(const model of Object.keys(signals))for(const grid of ['auto','110x41']){
    const state={...original,model,grid};
    const get=allowed=>discover(state,823,50,allowed).items;
    const v=s=>video(s.model,s.mode,s.grid);
    const size=s=>[v(s).cols,v(s).rows];
    assert.deepEqual(get([]),[state]);
    assert.deepEqual(get(['color-paper']),[state]);
    assert.deepEqual(get(['color-amber']),[state,{...state,color:'amber'}]);
    const options=get(['color-green','color-amber','color-paper']);
    assert.deepEqual(options.map(s=>s.color).sort(),['amber','green','paper']);
    for(const s of get(['mode']).slice(1)){
      assert.deepEqual(size(s),size(state));
      assert.notEqual(s.mode,state.mode);
      assert.equal(s.choice,state.choice);
      assert.equal(changes(state,s).length,1);
    }
    for(const s of get(['grid']).slice(1)){
      assert.notDeepEqual(size(s),size(state));
      assert.equal(s.mode,state.mode);
      assert.equal(changes(state,s).length,1);
    }
    const combined=get(['mode','grid','color-amber','color-green']);
    assert.equal(combined.length,25);
    assert.equal(new Set(combined.map(s=>[s.mode,...size(s),s.color].join('/'))).size,25);
    for(const [i,s] of combined.entries())
      assert.equal(changes(state,s).length,Math.min(3,Math.max(i%5,Math.floor(i/5))));
  }
});
test('Strength bounds signed moves, keeps the seed stable and leaves excluded effects untouched',async()=>{
  const {discover}=await import('../brackets.mjs');
  const state={...original,choice:{stop:'custom',amount:56,motion:true,
    custom:{base:'raster',amount:56,edits:{scan:50,echo:31,soft:12}}}};
  const set=n=>discover(state,345,n,['scan']).items.slice(1);
  const a=set(20),b=set(50);
  assert.ok(a.some(s=>s.choice.custom.edits.scan>50)&&a.some(s=>s.choice.custom.edits.scan<50));
  for(const s of a){
    const {scan,...other}=s.choice.custom.edits;
    assert.ok(Math.abs(scan-50)<=20);
    assert.deepEqual(other,{echo:31,soft:12});
    assert.equal(s.choice.custom.amount,56);
  }
  assert.ok(b.some(s=>Math.abs(s.choice.custom.edits.scan-50)>20));
  assert.deepEqual(discover(original,123,50,['period','snowHz']).items,[original]);
  const inactive={...state,choice:{...state.choice,amount:0,custom:{...state.choice.custom,amount:0}}};
  assert.equal(discover(inactive,12,50,['scan']).items[1].choice.custom.base,'clean');
  const inspect=n=>discover(original,4321,n).items.slice(1).map(s=>Object.keys(s.choice.custom.edits));
  assert.deepEqual(inspect(30),inspect(80));
});
const ink=[0,0,28,34,34,62,34,34,34,0,0,0];
test('Museum stores an exact one-bit screen with 64-byte rows and no interpolated glyph edges',async()=>{
  const {video}=await import('../video.mjs'),{Frame}=await import('../frame.mjs');
  const v=video(mac);
  const frame=new Frame(v,monaco??{65:ink},paper);
  assert.equal(frame.bytes.length,21888);
  assert.equal(frame.stride,64);
  assert.deepEqual(frame.x.slice(0,3),[16,22,28]);
  assert.deepEqual(frame.y.slice(0,3),[15,28,41]);
  // Second character straddles a byte boundary. Verify every exposed bit.
  frame.cell(1,0,'A');frame.cell(79,23,'A');
  const ref=new Uint8Array(21888);
  for(const [x,y] of [[22,15],[490,314]])for(let j=0;j<12;j++)for(let i=0;i<6;i++)
    if(ink[j]&(32>>i))ref[(y+j)*64+Math.floor((x+i)/8)]|=128>>((x+i)%8);
  assert.deepEqual(frame.bytes,ref);
  frame.clear();frame.cell(0,0,'A',1,null,true);
  assert.equal(frame.bytes[15*64+2],252);
  assert.ok(!new Frame(video(mac,'1','120'),monaco,paper).mono);
});
test('all signal profiles preserve their own grid and integer input boundaries',async()=>{
  const {signals,modes,video,bounds,coordinate}=await import('../video.mjs');
  const {Frame}=await import('../frame.mjs');
  for(const id of Object.keys(signals))for(const m of modes(id)){
    const v=video(id,m.id),f=new Frame(v,monaco??{65:ink},paper);
    assert.deepEqual([v.cols,v.rows],[m.cols,m.rows]);
    f.cell(v.cols-1,v.rows-1,'A');
    if(id===mac)assert.ok(f.mono);
    for(const axis of ['x','y']){
      const points=bounds(v,axis),n=points.length-1;
      for(let i=0;i<n;i++){
        assert.ok(points[i]<points[i+1]);
        assert.ok(Math.abs(coordinate((points[i]+points[i+1])/2,points)*n-i-.5)<1e-8);
      }
    }
  }
  assert.equal(video('dec-vt100','wide').cols,132);
  assert.equal(video(mac,'800x600','110x41').cols,110);
  assert.equal(video(mac,'800x600','110x41').width,800);
  for(const bad of ['320x1','319x200','9999x9999','401x400','__proto__',null,{}]){
    const v=video(mac,bad,bad);
    assert.equal(v.width,512);assert.equal(v.cols,80);
  }
});
test('picture bracketing is independent, bounded and reversible across refinements',async()=>{
  const {brackets,axes,steps,bookmarks}=await import('../brackets.mjs');
  const base={model:mac,mode:'1',grid:'auto',color:'paper',choice:{stop:'clean',amount:50,motion:true}};
  const sizes=brackets(base);
  assert.equal(sizes.at(2,2).mode,'1.5');
  assert.equal(sizes.at(1,2).grid,'120x36');
  for(const c of axes)for(const d of [0,1,2,3,4])for(const value of [c.min,c.max]){
    const levels=steps(c,value,d);
    assert.equal(new Set(levels).size,4);
    assert.ok(levels.every(n=>n>=c.min&&n<=c.max));
  }
  const both=brackets(base,['scan','bloom']).at(2,1);
  assert.deepEqual(both.choice.custom.edits,{scan:67,bloom:33});
  const more=brackets(both,['grain','snowHz'],1).at(3,3);
  assert.equal(more.choice.custom.edits.scan,67);
  assert.equal(base.choice.stop,'clean');
  const restored=bookmarks([null,{model:'__proto__'},{...more,label:'Museum',id:'1'}]);
  assert.equal(restored.length,1);
  assert.deepEqual(restored[0].choice.custom,more.choice.custom);
})
