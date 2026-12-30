// Run against a packaged static site. Replace the clipboard writer only.
// Test the actual ClipboardItem, capture-phase paste and browser image codec.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,join,sep} from 'node:path';
import {readCard} from '../machine.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=resolve(process.argv[2]);
const site='https://afterlight.test/demo/';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1080,height:850}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',async route=>{
    const url=route.request().url();
    if(!url.startsWith(site))return route.abort();
    const path=join(root,url.slice(site.length)||'index.html');
    if(!path.startsWith(root+sep))return route.abort();
    await route.fulfill({path,...(path.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
  });
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{write:async items=>{
      window.copied=await items[0].getType('image/png');
    }}});
  });
  await page.goto(site);
  await page.waitForFunction(()=>document.querySelector('#screen').dataset.raster);
  // Verify the packaged policy is enforced, not merely present in the HTML.
  const policy=await page.evaluate(async()=>{
    const violations=[];
    document.addEventListener('securitypolicyviolation',e=>violations.push(e.effectiveDirective));
    const script=document.createElement('script');
    script.textContent='window.afterlightInlineRan = true';
    document.head.append(script);
    await new Promise(resolve=>setTimeout(resolve,100));
    return {ran:window.afterlightInlineRan===true,violations};
  });
  assert.equal(policy.ran,false);
  assert.ok(policy.violations.includes('script-src-elem'));
  await page.click('#view-options');
  await page.click('#copy-card');
  await page.waitForFunction(()=>!document.querySelector('#copy-card').disabled);
  assert.match(await page.textContent('#card-status'),/Picture copied/);
  const download=page.waitForEvent('download');
  await page.click('#save-card');
  const bytes=await readFile(await (await download).path());
  const expected=readCard(bytes);
  assert.equal(expected.model,'dec-vt100');
  await page.evaluate(async()=>{
    const blob=window.copied;
    if(!blob||blob.type!=='image/png')throw Error('Missing PNG');
    const {readPicture}=await import('./card-image.mjs');
    const {cardPNG,readCard}=await import('./machine.mjs');
    const data=new Uint8Array(await blob.arrayBuffer());
    const state=readCard(data);
    const bitmap=await createImageBitmap(blob);
    const canvas=new OffscreenCanvas(bitmap.width,bitmap.height);
    canvas.getContext('2d').drawImage(bitmap,0,0);
    bitmap.close();
    window.stripped=await canvas.convertToBlob();
    const blank=new OffscreenCanvas(canvas.width,canvas.height);
    blank.getContext('2d').fillRect(0,0,blank.width,blank.height);
    const old=cardPNG(new Uint8Array(await (await blank.convertToBlob()).arrayBuffer()),state);
    if(JSON.stringify(await readPicture(old))!==JSON.stringify(state))throw Error('Legacy metadata failed');
    const other=cardPNG(new Uint8Array(await window.stripped.arrayBuffer()),{...state,graphics:!state.graphics});
    let rejected=false;
    try{await readPicture(other);}catch(e){rejected=e.message==='Conflicting settings';}
    if(!rejected)throw Error('Conflicting settings accepted');
    const jpeg=new OffscreenCanvas(480,Math.round(canvas.height*480/canvas.width));
    jpeg.getContext('2d').drawImage(canvas,0,0,jpeg.width,jpeg.height);
    window.jpeg=await jpeg.convertToBlob({type:'image/jpeg',quality:.7});
    for(const f of [blob,window.stripped,window.jpeg]){
      const got=await readPicture(f);
      if(JSON.stringify(got)!==JSON.stringify(state))throw Error('Image did not round trip');
    }
    const el=document.querySelector('#monitor');
    el.value='commodore-1702';await el.onchange();
  });
  await page.waitForFunction(()=>document.body.dataset.front==='commodore-1702');
  const send=async mode=>page.evaluate(mode=>{
    const data=new DataTransfer(),drop=mode==='drop',explicit=mode==='explicit';
    const target=document.querySelector(explicit?'#quality':'textarea');
    target.focus();
    let reached=false;
    const mark=()=>reached=true;
    target.addEventListener('paste',mark);
    const blob=drop?window.jpeg:window.stripped;
    data.items.add(new File([blob],drop?'pic.jpg':'pic.png',{type:blob.type}));
    if(!drop)data.setData('text/plain','caption');
    const e=drop?new DragEvent('drop',{dataTransfer:data,cancelable:true,bubbles:true}):
      new ClipboardEvent('paste',{clipboardData:data,cancelable:true,bubbles:true});
    target.dispatchEvent(e);
    target.removeEventListener('paste',mark);
    return {reached,cancelled:e.defaultPrevented};
  },mode);
  await page.evaluate(()=>{if(document.querySelector('#options').hidden)document.querySelector('#view-options').click();});
  assert.deepEqual(await send('explicit'),{reached:false,cancelled:true});
  await page.click('#card-keep');
  assert.equal(await page.getAttribute('body','data-front'),'commodore-1702');
  assert.deepEqual(await send('normal'),{reached:true,cancelled:false});
  await page.waitForSelector('#card-offer');
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA');
  await page.waitForFunction(async()=>{
    const {term}=await import('./terminal.mjs');
    const b=term.buffer.active;
    return b.getLine(b.baseY+b.cursorY).translateToString(true).endsWith('caption');
  });
  await page.click('#card-keep');
  await send('drop');
  await page.click('#card-apply');
  await page.waitForFunction(()=>document.body.dataset.front==='dec-vt100');
  await page.waitForFunction(()=>!document.querySelector('#open-card').disabled);
  await page.setViewportSize({width:320,height:540});
  await page.click('#view-options');
  await page.locator('#copy-card').scrollIntoViewIfNeeded();
  const bounds=await page.locator('#options').boundingBox();
  assert.ok(bounds.x>=0&&bounds.x+bounds.width<=320&&bounds.y+bounds.height<=540,JSON.stringify(bounds));
  await page.click('#view-options');
  await page.click('#new-tab');
  await page.keyboard.type('cd demos');await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#current-title').textContent==='demos');
  await page.click('#session-toggle');await page.click('#rename-session');
  await page.fill('#session-name','Demo tape');
  await page.press('#session-name','Enter');
  await page.waitForFunction(()=>document.querySelector('#current-title').textContent==='Demo tape');
  await page.click('#stack-trigger');
  await page.waitForSelector('#stack:is(.peek,.list)');
  await page.click('#spines [data-tab-key="1"]');
  await page.waitForSelector('#stack',{state:'hidden'});
  assert.equal(await page.getAttribute('#terminal>.shell-pane:not([hidden])','data-tab-key'),'1');
  await page.setViewportSize({width:1366,height:840});
  await page.click('#desk');
  for(const id of await page.locator('#monitor option').evaluateAll(options=>options.map(o=>o.value))){
    await page.selectOption('#monitor',id);
    await page.waitForSelector('#stack.placed[data-model="'+id+'"]');
    await page.dblclick('#spines [data-tab-key="2"]');
    await page.waitForSelector('#rename-dialog[open]');
    assert.equal(await page.inputValue('#session-name'),'Demo tape');
    await page.press('#session-name','Enter');
    await page.waitForSelector('#spines [data-tab-key="2"][aria-current=true]');
    assert.equal(await page.textContent('#current-title'),'Demo tape');
    await page.click('#spines [data-tab-key="1"]');
    await page.waitForSelector('#spines [data-tab-key="1"][aria-current=true]');
  }
  // The paste test left a caption on the first tab's command line.
  await page.keyboard.press('Control+u');
  await page.keyboard.type('exit');await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelectorAll('#spines button').length===1);
  assert.equal(await page.textContent('#current-title'),'Demo tape');
  await page.keyboard.type('exit');await page.keyboard.press('Enter');
  await page.waitForSelector('#demo-ended[open]');
  await page.waitForFunction(()=>document.querySelectorAll('#spines button').length===0);
  await page.click('#demo-start');
  await page.waitForSelector('#spines button[data-tab-key="3"]');
  assert.equal(await page.textContent('#current-title'),'guest');
  assert.deepEqual(errors,[]);
  console.log('Browser copy, PNG download, stripped pixels, conflict, paste, drop, mobile and all seven session stacks passed');
}finally{await browser.close();}
