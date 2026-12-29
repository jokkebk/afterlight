const assert=require('node:assert/strict');
const test=require('node:test');
const mac={model:'mac-128k',mode:'1.5',grid:'auto',color:'paper',choice:{stop:'clean',amount:50,motion:true}};
const vt={...mac,model:'dec-vt100',mode:'wide',grid:'fit',color:'white'};

test('first launch migrates names, optics, dormant mixes and full bookmarks without modifying them',async()=>{
  const {themes,library,recall,restoreChoice}=await import('../themes.mjs');
  const {picture}=await import('../signal.mjs');
  const custom={base:'snow',amount:37,edits:{snowHz:5,grain:85,bloom:12}};
  const preset={id:'user-123',label:'Night shift',custom,motion:false};
  const store={'afterlight.presets.v1':[preset],'afterlight.bookmarks.v1':[{...mac,label:'Studio',id:'42'}],
    'afterlight.tuning.v1':{amber:{stop:'clean',custom}}};
  const before=structuredClone(store),get=k=>store[k];
  const items=themes(get);
  assert.equal(items.length,10);
  assert.deepEqual(store,before);
  assert.deepEqual(recall(items[0],vt),mac);
  assert.equal(items[1].label,'Night shift');
  assert.equal(items[1].choice.motion,false);
  assert.deepEqual(items[1].choice,restoreChoice({stop:'user-123'},[preset]));
  assert.deepEqual(picture('green',items[1].choice),picture('green',{preset:custom}));
  assert.equal(recall(items[1],vt).color,'white');
  assert.equal(recall(items[1],vt).grid,'fit');
  assert.deepEqual(items[2].choice.custom,custom);
  assert.equal(new Set(items.map(t=>t.label)).size,items.length);
  store[library]=items;
  assert.deepEqual(themes(get),items);
  store[library]=[];
  assert.deepEqual(themes(get),[],'deleting every theme must not seed the library again');
});

test('layout is opt-in, preserves Fit and follows the exact saved size on other cabinets',async()=>{
  const {themeFrom,recall,themes}=await import('../themes.mjs');
  const {layoutVideo}=await import('../video.mjs');
  const look=themeFrom(mac,'1','Paper',false);
  assert.deepEqual(recall(look,vt),{...vt,choice:mac.choice,color:'paper'});
  assert.equal(look.layout,undefined);
  const setup=themeFrom(mac,'2','Workbench',true);
  assert.deepEqual(recall(setup,mac),mac);
  assert.deepEqual(recall(setup,vt),{...mac,model:vt.model,mode:'768x513',grid:'120x36'});
  const fit=themeFrom(vt,'3','Fit',true);
  assert.deepEqual(themes(()=>[fit]),[fit]);
  assert.equal(layoutVideo(recall(fit,mac),880,660).cols,80);
  assert.equal(recall(fit,mac).grid,'fit');
  assert.deepEqual(themeFrom(mac,'1','Paper',false,setup),look);
});

test('all canonical signals survive a round trip on every other chassis',async()=>{
  const {modes,signals,video}=await import('../video.mjs');
  const {recall,themeFrom}=await import('../themes.mjs');
  for(const id in signals)for(const m of modes(id)){
    const saved=themeFrom({...mac,model:id,mode:m.id},'1','Exact',true);
    for(const model in signals){
      const other=recall(saved,{...mac,model});
      const v=video(model,other.mode,other.grid);
      assert.deepEqual([v.width,v.height,v.cols,v.rows],[m.width,m.height,m.cols,m.rows],id+' → '+model);
    }
  }
});

test('all pairs work in either order and preserve unrelated choices',async()=>{
  const {axes,brackets}=await import('../brackets.mjs');
  const keys=['mode','grid','color',...axes.map(c=>c.id)];
  for(const a of keys)for(const b of keys){
    if(a===b)continue;
    const ab=brackets(mac,[a,b]),ba=brackets(mac,[b,a]);
    assert.deepEqual(ab.x,ba.y);
    assert.deepEqual(ab.at(1,2),ba.at(2,1));
    if(![a,b].includes('mode'))assert.equal(ab.at(0,0).mode,mac.mode);
    if(![a,b].includes('color'))assert.equal(ab.at(0,0).color,mac.color);
  }
  assert.equal(brackets(mac,['mode','color']).at(0,1).grid,'120x36');
  assert.equal(brackets(mac,['grid','mode']).at(3,3).grid,'auto');
  assert.equal(brackets(mac,['color','bloom']).x.length,5);
});
