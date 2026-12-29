import assert from 'node:assert/strict';

export async function themeChecks(page){
  const button=id=>page.click('#ex-'+id);
  const ready=()=>page.waitForFunction(()=>document.querySelector('#ex-board').dataset.ready==='true');
  const current=()=>page.evaluate(async()=>(await import('./terminal.mjs')).crt.tune.snapshot());
  const library=()=>page.evaluate(()=>JSON.parse(localStorage['afterlight.themes.v1']));
  const size=()=>page.textContent('#size');
  const original=await current(),initialSize=await size();
  await page.click('#explore');await ready();
  const tiles=page.locator('.tile');
  assert.deepEqual((await tiles.allTextContents()).slice(0,2),['Current','Machine default']);
  await tiles.nth(3).click();
  await button('edit-theme');
  await page.fill('#mix-scan','42');
  await page.click('#ex-effects summary');
  await page.fill('#mix-echo','61');
  await page.fill('#mix-mix','82');
  await page.click('#ex-colors [data-color=amber]');
  await button('motion');
  assert.ok(await page.isDisabled('#ex-pulse'));
  await button('new');
  assert.ok(!await page.isChecked('#ex-include'));
  const save=async text=>{
    await page.fill('#ex-name',text);await button('confirm');
  };
  await save('Current');
  assert.ok(await page.isVisible('#ex-error'));
  await save('Night shift');
  assert.ok(await page.isVisible('#ex-error'));
  await save('Portable');await ready();
  const item=(await library()).at(-1);
  assert.equal(item.layout,undefined);
  assert.equal(item.color,'amber');
  assert.equal(item.choice.motion,false);
  assert.equal(item.choice.custom.amount,82);
  assert.equal(item.choice.custom.edits.scan,42);
  assert.equal(item.choice.custom.edits.echo,61);
  assert.deepEqual(await current(),original,'saving does not apply');
  await button('edit-theme');
  await page.fill('#mix-scan','1');
  await button('cancel');
  assert.deepEqual((await library()).at(-1),item,'cancel leaves library alone');
  await page.click('#display-toggle');await ready();
  await tiles.nth(10).click();
  assert.equal(await size(),initialSize);
  await button('new');
  assert.ok(await page.isChecked('#ex-include'));
  await save('Workbench size');await ready();
  assert.ok(await tiles.last().locator('.tag').isVisible());
  await button('apply');
  assert.equal(await size(),'120 × 36');
  await page.click('#explore');await ready();
  await tiles.filter({hasText:'Portable'}).click();await button('apply');
  assert.equal(await size(),'120 × 36');
  assert.deepEqual(await current(),{choice:item.choice,color:item.color});
  await page.click('#display-toggle');
  await tiles.first().click();await button('apply');
  assert.equal(await size(),initialSize);
  // From a portable look, one click advances to a theme containing a
  // larger grid. The physical dial must never resize a shell.
  await page.getByRole('button',{name:'Picture preset',exact:true}).click();
  assert.equal(await size(),initialSize);
  await page.click('#explore');
  await tiles.filter({hasText:'Portable'}).click();
  await button('update');await save('Night <b>desk</b>');await ready();
  assert.equal(await page.locator('.caption b').count(),0);
  assert.equal((await library()).at(-2).label,'Night <b>desk</b>');
  await button('delete');await button('dismiss');
  assert.equal((await library()).length,9);
  for(const name of ['Night <b>desk</b>','Workbench size']){
    await tiles.filter({hasText:name}).click();
    await button('delete');await button('confirm');await ready();
  }
  assert.equal((await library()).length,7);
  await tiles.nth(1).click();await button('apply');
  assert.deepEqual(await current(),original);
  console.log('Theme library, exact settings, resizing, appearance-only recall, dial, cancel and delete passed');
}

export async function scrollChecks(page){
  await page.click('#focus');
  const pos=()=>page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    return term.buffer.active.viewportY;
  });
  const wheel=async(x,y,delta)=>{
    await page.mouse.move(x,y);await page.mouse.wheel(0,delta);await page.waitForTimeout(100);
  };
  const [x,y]=await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    const lines=Array.from({length:100},(_,i)=>'history '+i);
    await new Promise(done=>term.write('\r\n'+lines.join('\r\n'),done));
    return [innerWidth/2,innerHeight/2];
  });
  await page.waitForTimeout(150);
  const before=await pos();
  await page.mouse.move(x,y);
  for(let i=0;i<16;i++)await page.mouse.wheel(0,-4);
  await page.waitForTimeout(120);
  const rows=before-await pos();
  assert.ok(rows>=1&&rows<=6,'64 small pixels should move a few rows, got '+rows);
  await wheel(12,120,-100);
  const margin=await pos();
  assert.ok(margin<before-rows,'scroll over the margin');
  await page.keyboard.press('Meta+=');
  await page.waitForTimeout(100);
  const crop=()=>page.locator('#screen').getAttribute('data-crop');
  const start=await crop();
  await page.keyboard.down('Alt');await wheel(x,y,110);await page.keyboard.up('Alt');
  assert.notEqual(await crop(),start);
  assert.equal(await pos(),margin,'panning should never scroll the buffer');
  await page.click('#focus');
  await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    term.scrollToBottom();
    await new Promise(done=>term.write('\x1b[?1049h\x1b[?1000h\x1b[?1006h',done));
    window.wheels=[];
    window.traceWheel=term.onData(d=>window.wheels.push(d));
  });
  await wheel(x,y,-110);
  assert.match(await page.evaluate(()=>window.wheels.join('')),/\x1b\[<64;\d+;\d+M/);
  await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    window.traceWheel.dispose();delete window.traceWheel;delete window.wheels;
    await new Promise(done=>term.write('\x1b[?1006l\x1b[?1000l\x1b[?1049l',done));
  });
  await page.keyboard.press('Control+u');await page.keyboard.press('Enter');
  await page.click('#desk');
  console.log('Trackpad deltas, margins, zoom panning and application mouse reporting passed');
}
