import assert from 'node:assert/strict';

async function terminalPreview(page,ready,fingerprints){
  const click=async id=>{await page.click('#ex-'+id);await ready();};
  const allChanged=async hashes=>{
    const now=await fingerprints();
    assert.equal(now.filter((h,i)=>h!==hashes[i]).length,16);
    return now;
  };
  const status=()=>page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    return [term.cols,term.rows,term.buffer.active.viewportY,term.getSelection(),
      document.querySelector('#screen').dataset.crop];
  });
  // Exercise the real xterm flag in both readers, including partial updates.
  const cursorChecks=await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    const {capture}=await import('./preview.mjs');
    const {cursorVisible}=await import('./cursor.mjs');
    const {Frame}=await import('./frame.mjs');
    const {video}=await import('./video.mjs');
    const write=s=>new Promise(r=>term.write(s,r));
    const frame=new Frame(video('mac-128k'),null,term.options.theme);
    const cursor=shot=>shot.lines.flat().filter(c=>c.cursor).map(c=>c.x);
    await write('\x1b[?1049h\x1b[2J\x1b[H\x1b[31mA\x1b[0m界\x1b[8mZ\x1b[0m\x1b[2;5H\x1b[?25h');
    const shown=capture(term),before=JSON.stringify(shown.lines.map(row=>row.map(c=>[c.x,c.text,c.cursor])));
    let live=[];const cell=frame.cell;frame.cell=function(...args){if(args[6])live.push([args[0],args[1]]);return cell.apply(this,args);};
    frame.update(term);const shownLive=live.slice();
    let selected=[];term.select(0,0,1);frame.cell=function(...args){if(args[5])selected.push([args[0],args[1]]);return cell.apply(this,args);};
    frame.update(term);const selectionSnapshot=capture(term);term.clearSelection();
    frame.cell=function(...args){if(args[6])live.push([args[0],args[1]]);return cell.apply(this,args);};
    frame.update(term);
    await write('\x1b[?25l');live=[];frame.update(term,{start:1,end:1});const hiddenLive=live;
    const hidden=cursor(capture(term));
    const partial=frame.bytes.slice();frame.update(term);const equal=partial.every((v,i)=>v===frame.bytes[i]);
    await write('\x1b[?25h\x1b[3;7H');live=[];frame.update(term);const moved=live;
    const isolated=before===JSON.stringify(shown.lines.map(row=>row.map(c=>[c.x,c.text,c.cursor])));
    const result={shown:cursor(shown),shownLive,hidden,hiddenLive,moved,equal,isolated,selected,selectionCell:selectionSnapshot.lines[0][0].text,fallback:cursorVisible({})};
    await write('\x1b[?1049l');return result;
  });
  assert.deepEqual(cursorChecks,{shown:[4],shownLive:[[4,1]],hidden:[],hiddenLive:[],moved:[[6,2]],equal:true,isolated:true,selected:[[0,0]],selectionCell:'A',fallback:true});
  // An agent-style TUI in xterm's real alternate screen, with a selection
  // outside the middle of the display. No external agent or shell command.
  const initial=await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    const {capture}=await import('./preview.mjs');
    const lines=Array.from({length:term.rows},(_,i)=>
      '│ \x1b[38;2;232;134;107m'+i.toString().padStart(2,'0')+'\x1b[0m  '+(i===7?'snapshot-only':'working tree ')+'  界  │  '+i+' changed files');
    await new Promise(r=>term.write('\x1b[?1049h\x1b[2J\x1b[H'+lines.join('\r\n')+'\x1b[8mconcealed\x1b[0m',r));
    term.select(6,7,13);
    const shot=capture(term);
    return [shot.home,shot.lines[7].find(c=>c.x===2).cell.getFgColor(),
      shot.lines[7].find(c=>c.text==='界').span,shot.lines.at(-1).map(c=>c.text).join('').includes('concealed')];
  });
  assert.deepEqual(initial,[[12.5,7.5],0xe8866b,2,false]);
  const original=await status();
  await page.click('#display-toggle');await ready();
  assert.equal(await page.getAttribute('#ex-demo','aria-pressed'),'true');
  const demo=await fingerprints();
  await click('terminal');
  const first=await allChanged(demo);
  const box=await page.locator('.tile canvas').nth(7).boundingBox();
  const {x,y,width:w,height:h}=box;
  const details=await page.textContent('#ex-details');
  await page.mouse.move(x+w*.5,y+h*.5);await page.mouse.down();
  await page.mouse.move(x+w*.2,y+h*.25,{steps:6});await page.mouse.up();await ready();
  const moved=await allChanged(first);
  assert.equal(await page.textContent('#ex-details'),details,'drag should not pick a tile');
  await page.mouse.wheel(0,-160);
  await page.waitForFunction(()=>document.querySelector('#ex-level').textContent!=='0.62×');
  await ready();await allChanged(moved);
  const zoom=await page.textContent('#ex-level');
  await page.click('[data-pair="scan,grille"]');await ready();assert.equal(await page.textContent('#ex-level'),zoom);
  const before=await fingerprints();
  const map=await page.locator('#ex-map').boundingBox();
  await page.mouse.click(map.x+map.width*.27,map.y+map.height*.64);await ready();
  const jumped=await allChanged(before);
  await page.locator('#ex-map').press('ArrowRight');await ready();await allChanged(jumped);
  await page.keyboard.press('Meta+=');await ready();
  assert.notEqual(await page.textContent('#ex-level'),zoom);
  await click('discover');
  if(await page.isChecked('#ex-live'))await click('live');
  const firstSet=await fingerprints();
  assert.equal(firstSet.length,25);
  assert.ok(new Set(firstSet).size>=18,'visible diversity on a monochrome display');
  const counts=await page.locator('.tile').evaluateAll(bs=>bs.map(b=>b.dataset.count));
  assert.deepEqual(counts,Array.from({length:25},(_,i)=>i?String(Math.max(i%5,Math.floor(i/5))):'Current'));
  assert.ok(await page.isDisabled('#ex-branch'));
  await page.locator('.tile').nth(12).press('ArrowUp');await ready();
  assert.equal(await page.locator('.tile').nth(7).getAttribute('aria-pressed'),'true');
  await click('branch');
  const second=await fingerprints();
  assert.equal(second[0],firstSet[7],'selection becomes exact top left');
  await click('shuffle');
  const third=await fingerprints();
  assert.equal(third[0],second[0]);
  assert.ok(third.filter((h,i)=>h!==second[i]).length>=18);
  await click('back');assert.deepEqual(await fingerprints(),second);
  await click('back');assert.deepEqual(await fingerprints(),firstSet);
  assert.equal(await page.locator('.tile').nth(7).getAttribute('aria-pressed'),'true');
  await page.locator('#ex-map').press('ArrowLeft');await ready();
  const shift=await fingerprints();
  assert.equal(shift.filter((h,i)=>h!==firstSet[i]).length,25);
  await page.keyboard.press('Meta+-');await ready();
  assert.equal((await fingerprints()).filter((h,i)=>h!==shift[i]).length,25);
  await click('new');await page.fill('#ex-name','Discovery');await click('dismiss');
  // A single slider gesture is one step back, regardless of input frequency.
  const slider=await page.locator('#ex-range').boundingBox();
  await page.mouse.move(slider.x+slider.width*.55,slider.y+slider.height*.5);
  await page.mouse.down();
  await page.mouse.move(slider.x+slider.width*.82,slider.y+slider.height*.5,{steps:5});
  await page.mouse.up();await ready();
  assert.ok(Number(await page.inputValue('#ex-range'))>70);
  await click('back');
  assert.equal(await page.inputValue('#ex-range'),'55');
  const openFilters=async()=>{if(await page.isHidden('#ex-parameters'))await click('vary');};
  await openFilters();
  await page.getByRole('button',{name:'Only Phosphor'}).click();await ready();
  assert.equal((await fingerprints()).length,5);
  assert.ok(await page.isDisabled('#ex-range'));
  await click('none');assert.equal(await page.locator('.tile').count(),1);
  await click('allow-color-amber');
  assert.equal(await page.locator('.tile').count(),2);
  await page.locator('.tile').nth(1).click();await ready();
  assert.equal(await page.getAttribute('#ex-colors [aria-pressed=true]','data-color'),'amber');
  await click('branch');
  assert.equal(await page.locator('.tile').count(),1,'the only allowed colour is now current');
  await click('back');
  assert.equal(await page.getAttribute('#ex-colors [aria-pressed=true]','data-color'),'amber');
  await openFilters();
  await page.getByRole('button',{name:'Only Resolution'}).click();await ready();
  const resLabels=await page.locator('.tile').evaluateAll(bs=>bs.map(b=>b.title));
  assert.ok(resLabels.length>10&&resLabels.some(s=>s.includes('Signal')&&s.includes('Grid')));
  assert.ok(resLabels.slice(1).every(s=>s.includes('Signal')||s.includes('Grid')));
  await click('allow-grid');
  assert.equal(await page.locator('.tile').count(),4,'three other Macintosh signals');
  await click('all');
  assert.equal(await page.locator('.tile').count(),25);
  await click('defaults');await click('done');
  assert.deepEqual(await status(),original);
  await click('gallery');await click('edit-theme');await click('compare');
  await page.click('[data-pair="mode,grid"]');await page.keyboard.press('Meta+0');await ready();
  assert.equal(await page.getAttribute('body','data-view'),'focus');
  assert.deepEqual(await fingerprints(),first);
  assert.deepEqual(await status(),original);
  await click('new');await page.fill('#ex-name','Snapshot test');await click('confirm');
  assert.ok(await page.evaluate(()=>!localStorage.getItem('afterlight.themes.v1').includes('snapshot-only')));
  await click('delete');await click('confirm');await click('edit-theme');await click('compare');
  await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    await new Promise(r=>term.write('\x1b[2J\x1b[H'+Array(term.rows).fill('X'.repeat(60)).join('\r\n'),r));
  });
  // Force another render while new output is arriving.
  await click('original');await click('original');
  assert.deepEqual(await fingerprints(),first);
  await click('refresh');await allChanged(first);
  await click('demo');assert.deepEqual(await fingerprints(),demo);
  await click('terminal');await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.querySelector('#ex-board').childElementCount===0);
  assert.ok(await page.evaluate(()=>['ex-map','ex-proof'].every(id=>{
    const c=document.getElementById(id);
    return !c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((n,i)=>i%4!==3&&n);
  })));
  const scrolled=await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    const {capture}=await import('./preview.mjs');
    const rows=Array.from({length:term.rows*2},(_,i)=>'line '+i);
    await new Promise(r=>term.write('\x1b[?1049l\r\n'+rows.join('\r\n'),r));
    term.scrollLines(-5);
    const b=term.buffer.active,s=capture(term);
    const last=Array(term.cols).fill(' ');
    for(const c of s.lines.at(-1))last[c.x]=c.text;
    return [b.baseY-b.viewportY,s.lines.length,last.join('').trimEnd(),rows.at(-6),s.lines.flat().filter(c=>c.cursor).length];
  });
  assert.deepEqual(scrolled.slice(0,3),[5,original[1],scrolled[3]]);
  assert.equal(scrolled[4],0,'scrolled viewport does not show the off-screen cursor');
  const scrollStatus=await status();
  await page.click('#explore');await ready();await click('terminal');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.querySelector('#ex-board').childElementCount===0);
  assert.deepEqual(await status(),scrollStatus);
  await page.evaluate(async()=>(await import('./terminal.mjs')).term.scrollToBottom());
  await page.keyboard.press('Enter');
  console.log('Linked previews, snapshot isolation, curated filters, strength, undo and scrolled viewport passed');
}

export async function variations(page){
  // Hit the optical reconstruction path for every built-in signal family.
  // Use the real terminal's alternate buffer so graphics tests also cover the
  // resize and upload lifecycle. Discard its content before returning to zsh.
  const count=await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    const {signals,modes}=await import('./video.mjs');
    const monitor=document.querySelector('#monitor');
    const {applyVideo}=await import('./terminal.mjs');
    const screen=document.querySelector('#screen'),gl=screen.getContext('webgl2');
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    const write=text=>new Promise(r=>term.write(text,r));
    let runs=0;
    await write('\x1b[?1049h');
    for(const id of Object.keys(signals)){
      monitor.value=id;await monitor.onchange();
      for(const m of modes(id)){
        applyVideo(m.id,'auto');
        await write('\x1b[2J\x1b[H'+Array(term.rows).fill('Aa01 ./ Äö 1984 '.repeat(Math.ceil(term.cols/16)).slice(0,term.cols-1)).join('\r\n'));
        await frame();await frame();
        if(term.cols!==m.cols||term.rows!==m.rows||screen.dataset.signal!==m.width+' × '+m.height)
          throw Error('Geometry mismatch on '+id+' '+m.id);
        const pixels=new Uint8Array(64*64*4);
        gl.readPixels((screen.width-64)>>1,(screen.height-64)>>1,64,64,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const green=pixels.filter((_,i)=>i%4===1);
        if(Math.max(...green)-Math.min(...green)<8||gl.getError()!==gl.NO_ERROR)
          throw Error('Empty picture or GPU error on '+id+' '+m.id);
        runs++;
      }
      applyVideo('1','auto');
    }
    await write('\x1b[?1049l');
    return runs;
  });
  assert.equal(count,31);
  console.log(count+' native and enhanced optical paths passed');
  const grid=()=>page.textContent('#size');
  const video=()=>page.locator('#screen').getAttribute('data-signal');
  const crop=()=>page.locator('#screen').getAttribute('data-crop');
  const change=async(id,value)=>{
    await page.selectOption('#'+id,value);
    if(id==='monitor')await page.waitForFunction(value=>document.body.dataset.front===value,value);
  };
  const button=id=>page.click('#'+id);
  const ready=()=>page.waitForFunction(()=>document.querySelector('#ex-board').dataset.ready==='true');
  await button('focus');
  await change('monitor','mac-128k');
  await page.waitForFunction(()=>document.querySelector('#screen').dataset.signal==='512 × 342');
  assert.equal(await grid(),'80 × 24');
  const base=await crop();
  await page.keyboard.press('Meta+=');
  await page.waitForFunction(base=>document.querySelector('#screen').dataset.crop!==base,base);
  const zoomed=await crop();
  await page.mouse.move(450,330);
  await page.keyboard.down('Alt');
  await page.mouse.down();await page.mouse.move(375,278,{steps:5});await page.mouse.up();
  await page.keyboard.up('Alt');
  await page.waitForFunction(z=>document.querySelector('#screen').dataset.crop!==z,zoomed);
  const panned=await crop();
  await page.keyboard.press('Meta+0');
  assert.equal(await page.getAttribute('body','data-view'),'clean');
  await page.click('#back-crt');
  assert.equal(await page.getAttribute('body','data-view'),'focus');
  assert.equal(await crop(),panned);
  assert.equal(await page.evaluate(async()=>(await import('./terminal.mjs')).term.getSelection()),'');
  await button('view-options');
  await page.locator('#zoom').evaluate(s=>{s.value=4;s.oninput();});
  await page.waitForFunction(()=>document.querySelector('#zoom-label').textContent==='16×');
  const scaled=await page.evaluate(()=>{
    const c=document.querySelector('#screen');
    return [c.width*c.height,innerWidth*innerHeight*devicePixelRatio**2];
  });
  assert.ok(scaled[0]<=Math.max(2073600,scaled[1]*2));
  assert.equal(await grid(),'80 × 24');
  assert.equal(await video(),'512 × 342');
  await button('recenter');await button('view-options');
  await page.waitForFunction(base=>document.querySelector('#screen').dataset.crop===base,base);
  const tiles=page.locator('.tile');
  const fingerprints=()=>page.locator('.tile canvas').evaluateAll(cs=>cs.map(c=>{
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let hash=0;for(let i=0;i<d.length;i+=28)hash=Math.imul(hash^d[i],16777619);
    return hash;
  }));
  await terminalPreview(page,ready,fingerprints);
  await button('display-toggle');await ready();
  assert.equal(await tiles.count(),16);
  assert.equal(await page.getAttribute('#ex-demo','aria-pressed'),'true');
  assert.equal(new Set(await fingerprints()).size,16);
  await tiles.nth(10).click();
  assert.equal(await grid(),'80 × 24');
  assert.equal(await page.textContent('#ex-apply'),'Apply & resize');
  await page.click('[data-pair="scan,grille"]');await ready();
  assert.equal(new Set(await fingerprints()).size,16);
  await tiles.nth(6).click();
  await button('ex-refine');await ready();
  await tiles.nth(9).click();await ready();
  await button('ex-original');assert.ok(await page.isDisabled('#ex-apply'));
  await button('ex-original');
  await button('ex-new');
  assert.ok(await page.isChecked('#ex-include'));
  await page.fill('#ex-name','Workbench');await button('ex-confirm');await ready();
  await button('ex-cancel');
  assert.equal(await video(),'512 × 342');
  await button('explore');await ready();
  await tiles.filter({hasText:'Workbench'}).click();await ready();
  await button('ex-apply');
  await page.waitForFunction(()=>document.querySelector('#screen').dataset.signal==='768 × 513');
  assert.equal(await grid(),'120 × 36');
  const current=()=>page.evaluate(async()=>(await import('./terminal.mjs')).crt.tune.snapshot());
  assert.equal((await current()).choice.stop,'custom');
  await button('explore');await button('ex-edit-theme');await button('ex-compare');
  await page.click('[data-pair="grain,snowHz"]');await ready();
  const frozen=await fingerprints();
  await page.waitForTimeout(600);
  const animated=await fingerprints();
  assert.notDeepEqual(animated,frozen);
  await button('ex-live');await ready();
  const still=await fingerprints();
  await page.waitForTimeout(400);
  assert.deepEqual(await fingerprints(),still);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#explorer',{state:'hidden'});
  await button('display-toggle');await change('video','edit');
  await page.fill('#signal-w','800');await page.fill('#signal-h','600');await button('set-video');
  assert.equal(await video(),'768 × 513','custom signal is a preview until Apply');
  await change('grid','edit');await page.fill('#grid-w','110');await page.fill('#grid-h','41');await button('set-grid');
  await button('ex-apply');
  assert.equal(await video(),'800 × 600');
  assert.equal(await grid(),'110 × 41');
  await button('display-toggle');
  await change('video','1');await change('grid','auto');await button('ex-apply');
  // A phosphor-only variation can be applied without replacing Fit window
  // with the current concrete size or changing the signal or picture.
  await button('display-toggle');await change('grid','fit');await button('ex-apply');
  const fitSize=await grid(),preset=(await current()).choice;
  await page.keyboard.press('Meta+Shift+e');await ready();
  if(await page.isHidden('#ex-parameters'))await button('ex-vary');
  await button('ex-none');await button('ex-allow-color-amber');await ready();
  await tiles.nth(1).click();await ready();await button('ex-apply');
  await page.waitForSelector('#explorer',{state:'hidden'});
  assert.equal((await current()).color,'amber');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['afterlight.video.mac-128k']).grid),'fit');
  assert.equal(await grid(),fitSize);
  assert.equal(await video(),'512 × 342');
  assert.deepEqual((await current()).choice,preset);
  await page.keyboard.press('Meta+Shift+e');await ready();
  assert.equal(await tiles.count(),1,'checklist survives reopening with the only allowed colour selected');
  if(await page.isHidden('#ex-parameters'))await button('ex-vary');
  await button('ex-defaults');await button('ex-done');await button('ex-cancel');
  await button('display-toggle');await change('grid','auto');await button('ex-apply');
  await button('explore');await tiles.nth(1).click();await button('ex-apply');
  await change('monitor','terminal-74');
  await button('desk');
  assert.equal(await page.evaluate(()=>document.querySelector('#screen').getContext('webgl2').getError()),0);
  console.log('Variations, zoom, panning, custom geometry, cancel and theme recall passed');
}
