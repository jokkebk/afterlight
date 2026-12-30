// Physical session stacks in a temporary Electron profile and home.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {_electron}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=mkdtempSync(join('/private/tmp','afterlight-stacks-'));
writeFileSync(join(dir,'.zshrc'),"PROMPT='test> '\n");
const retina=process.argv.includes('--retina');
const app=await _electron.launch({executablePath:createRequire(import.meta.url)('electron'),
  args:[join(root,'test/quiet.cjs'),'--mute-audio',...(retina?['--force-device-scale-factor=2']:[]),'--user-data-dir='+join(dir,'profile')],
  cwd:root,env:{HOME:dir,PATH:'/usr/bin:/bin:/usr/sbin:/sbin',LANG:'en_US.UTF-8'}});
try{
  const page=await app.firstWindow();
  page.setDefaultTimeout(60000);
  const errors=[];page.on('pageerror',error=>{console.error(error);errors.push(error.message);});
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
  const resize=(w,h)=>app.evaluate(({BrowserWindow},[w,h])=>BrowserWindow.getAllWindows()[0].setContentSize(w,h),[w,h]);
  const change=id=>page.evaluate(async id=>{
    const monitor=document.querySelector('#monitor');
    monitor.value=id;await monitor.onchange();
  },id);
  await resize(1280,800);
  const machines=await page.locator('#monitor option').evaluateAll(options=>options.map(o=>o.value));
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
  const selected=async key=>page.waitForFunction(k=>
    document.querySelector('#spines [aria-current=true]')?.dataset.tabKey===String(k)&&
    document.querySelector('#terminal>.shell-pane:not([hidden])')?.dataset.tabKey===String(k),key);
  const escape=()=>page.keyboard.press('Escape');
  const screenshot=async id=>{
    if(!process.env.STACK_SHOTS)return;
    await page.evaluate(()=>document.querySelector('#deck').classList.remove('shown'));
    await page.waitForTimeout(300);
    await page.screenshot({path:join(process.env.STACK_SHOTS,id+'.png'),scale:retina?'device':'css'});
  };
  const geometry=async(id,count,requireDesk)=>{
    await settle();
    await page.waitForFunction(()=>!document.querySelector('#media').classList.contains('loading')||document.querySelector('#stack').hidden);
    const result=await page.evaluate(()=>{
      const stack=document.querySelector('#stack');
      if(stack.hidden)return null;
      const r=stack.getBoundingClientRect();
      const hits=[...document.querySelectorAll('#keyboard button,.dial,#terminal')].filter(el=>{
        const a=el.getBoundingClientRect();
        return a.width&&a.height&&a.bottom>r.top&&a.top<r.bottom&&a.right>r.left&&a.left<r.right;
      }).map(el=>el.id||el.getAttribute('aria-label'));
      const buttons=[...document.querySelectorAll('#spines button')];
      return {hits,model:stack.dataset.model,placed:stack.classList.contains('placed'),
        inside:r.left>=0&&r.right<=innerWidth&&r.top>0&&r.bottom<=innerHeight,
        size:[innerWidth,innerHeight],bounds:r.toJSON(),
        targets:buttons.every(b=>{
          const rect=b.getBoundingClientRect();
          return rect.height>=23&&b.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
        }),count:buttons.length};
    });
    if(!requireDesk&&!result)return;
    assert.ok(result&&result.model===id&&result.inside&&result.placed&&result.targets&&
      result.count===Math.min(count,6)&&result.hits.length===0,id+' '+JSON.stringify(result));
  };
  async function add(title){
    await page.evaluate(()=>document.querySelector('#new-tab').click());
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
    await label(title);
  }
  async function label(title){
    await page.evaluate(async title=>{
      const {term}=await import('./terminal.mjs');
      await new Promise(resolve=>term.write('\x1b]0;'+title+'\x07',resolve));
    },title);
  }
  const action=id=>page.evaluate(id=>document.getElementById(id).click(),id);
  const resizes=()=>app.evaluate(({app})=>app.testResizeCount);
  for(const id of machines){
    await change(id);await geometry(id,1,true);
    await screenshot('single-'+id);
  }
  await label('Afterlight');
  await page.mouse.move(2,220);
  await page.evaluate(()=>document.querySelector('#deck').classList.add('shown'));
  const deckWidth=await page.locator('#deck').evaluate(el=>el.offsetWidth);
  assert.equal(await page.locator('#stack-add').evaluate(b=>getComputedStyle(b).opacity),'0');
  await page.hover('#media');
  assert.equal(await page.locator('#stack-add').evaluate(b=>getComputedStyle(b).opacity),'1');
  await page.click('#stack-add');
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='Shell'&&
    document.querySelectorAll('#terminal>.shell-pane').length===2);
  assert.equal(await page.locator('#deck').evaluate(el=>el.offsetWidth),deckWidth);
  await label('Build docs');
  for(const title of ['Tests','Scratch'])await add(title);
  await page.click('#spines [data-tab-key="2"]');
  await page.waitForTimeout(250);
  const group=(await page.evaluate(()=>desktop.sessionsWatch(true)))[0];
  const send=(key,data)=>page.evaluate(([s,d])=>desktop.input(s.key,s.serial,d),[group.tabs.find(s=>s.key===key),data]);
  // Four real login shells, identical synthetic app titles, no Claude process.
  await change('dec-vt100');await geometry('dec-vt100',4,true);
  const beforeNames=await resizes();
  for(const name of ['afterlight','storefront','työpöytä'])mkdirSync(join(dir,name));
  for(const [i,name] of ['afterlight','storefront','afterlight','työpöytä'].entries())
    await send(i+1,"cd ~/"+name+" && printf '\\033]0;✳ Claude Code\\007'\r");
  await page.waitForFunction(()=>document.querySelector('#current-title').textContent==='storefront'&&
    document.querySelector('#spines [data-tab-key="3"]').getAttribute('aria-label').includes('3 · afterlight')&&
    document.querySelector('#spines [data-tab-key="4"]').textContent.includes('työpöytä'));
  const snapshot=async()=>(await page.evaluate(()=>desktop.sessionsWatch(true)))[0].tabs.map(s=>s.name);
  assert.deepEqual(await snapshot(),['1 · afterlight','storefront','3 · afterlight','työpöytä']);
  await page.mouse.move(10,220);await screenshot('automatic');
  const rename=async(key,name)=>{
    await page.click('#spines [data-tab-key="'+key+'"]',{button:'right'});
    await page.fill('#session-name',name);
    if(key===3)await screenshot('rename');
    await page.press('#session-name','Enter');
    await page.waitForSelector('#rename-dialog',{state:'hidden'});
  };
  await rename(3,'Fix terminal paste handling');
  await selected(2);
  await send(3,"printf '\\033]2;✻ Another task · Claude Code\\007'\r");
  await page.waitForFunction(()=>
    document.querySelector('#spines [data-tab-key="3"]').getAttribute('aria-label').includes('Another task'));
  assert.equal((await snapshot())[2],'Fix terminal paste handling');
  assert.equal(await page.locator('#spines [data-tab-key="3"] .wrapped').count(),1);
  await rename(2,'Checkout redesign');
  await page.mouse.move(10,220);await screenshot('names');
  await page.click('#spines [data-tab-key="3"]',{button:'right'});
  await page.fill('#session-name','Discard');
  await escape();
  await page.waitForFunction(()=>document.activeElement.tagName==='TEXTAREA');
  assert.equal((await snapshot())[2],'Fix terminal paste handling');
  await page.focus('#spines [data-tab-key="3"]');await page.keyboard.press('F2');
  await page.click('#use-automatic');
  assert.equal((await snapshot())[2],'Another task');
  await page.evaluate(async()=>{
    const show=document.querySelector('#rename-session');
    show.click();
    const closed=new Promise(resolve=>document.querySelector('#rename-dialog').addEventListener('close',resolve,{once:true}));
    document.querySelector('#rename-cancel').click();
    show.click();
    await closed;
  });
  assert.equal(await page.inputValue('#session-name'),'Checkout redesign');
  await page.fill('#session-name','  ');await page.press('#session-name','Enter');
  assert.equal((await snapshot())[1],'storefront');
  await send(2,"printf '\\033]7;file://remote/work/Remote%%20repo\\007'\r");
  await page.waitForFunction(()=>document.querySelector('#current-title').textContent==='Remote repo');
  await page.waitForFunction(()=>document.activeElement.tagName==='TEXTAREA');
  assert.equal(await resizes(),beforeNames);
  for(const [i,name] of ['Afterlight','Build docs','Tests','Scratch'].entries())
    await send(i+1,"printf '\\033]0;"+name+"\\007'\r");
  await page.waitForFunction(()=>document.querySelector('#spines [data-tab-key="3"] span').textContent==='Tests');
  console.log('Same-title shells, real folders, manual override, two-line DEC label, reset and focus passed.');
  await send(3,"printf '\\007'\r");
  await page.waitForSelector('#spines [data-tab-key="3"][data-mark="!"]');
  for(const id of machines){
    await change(id);await geometry(id,4,true);
    await page.mouse.move(10,220);await screenshot(id);
    assert.equal(await page.locator('#pressed').isVisible(),['dec-vt100','adm-3a'].includes(id));
    if(['dec-vt100','adm-3a'].includes(id)){
      const coverage=await page.evaluate(()=>document.querySelector('#pressed').getBoundingClientRect().width/document.querySelector('#media').getBoundingClientRect().width);
      assert.ok(coverage>.53&&coverage<.55);
    }
    if(id==='commodore-1702'){
      await page.hover('#spines button[data-tab-key="1"]');
      await page.hover('#stack-add');
      await screenshot('hover');
    }
    const before=await resizes();
    await page.dblclick('#spines button[data-tab-key="1"]');
    await selected(1);
    await page.waitForSelector('#rename-dialog[open]');
    assert.equal(await page.inputValue('#session-name'),'Afterlight');
    await escape();
    for(const k of [1,2]){
      await page.locator('#spines button[data-tab-key="'+k+'"]').click();
      await selected(k);
      assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA');
    }
    assert.equal(await resizes(),before);
    await resize(1480,1080);await page.waitForFunction(()=>innerWidth===1480);
    await geometry(id,4,true);
    await resize(960,740);await page.waitForFunction(()=>innerWidth===960);
    await geometry(id,4,false);
    await resize(1280,800);await page.waitForFunction(()=>innerWidth===1280);
    for(const view of ['tube','focus','flat','clean']){
      await action(view);await settle();
      assert.equal(await page.isVisible('#stack'),false,id+' '+view);
      const n=await resizes();
      if(view!=='focus'){
        await action('stack-trigger');await settle();
        assert.equal(await page.isVisible('#stack.peek'),true);
        if(view==='tube'){
          await page.dblclick('#stack.peek #spines [data-tab-key="2"]');
          await page.waitForSelector('#rename-dialog[open]');
          assert.equal(await page.inputValue('#session-name'),'Build docs');
        }
        await escape();await settle();
        assert.equal(await page.isVisible('#stack'),false);
        assert.equal(await resizes(),n);
        continue;
      }
      await page.mouse.move(20,3);
      await page.hover('#stack-trigger');
      await page.waitForSelector('#stack.peek');
      assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA');
      const target=await page.locator('#spines [data-tab-key="3"]').boundingBox();
      await page.mouse.move(target.x+target.width/2,target.y+target.height/2);
      if(id==='dec-vt100'&&process.env.STACK_SHOTS){
        await page.screenshot({path:join(process.env.STACK_SHOTS,'zoom.png')});
      }
      assert.match(await page.textContent('#stack-detail'),/Tests · Bell/);
      await page.mouse.move(1160,610);
      await page.waitForSelector('#stack',{state:'hidden'});
      assert.equal(await resizes(),n);
    }
    await action('desk');await settle();
    console.log(id,'single, 4 tabs, narrow, zoom peeks, clicks passed');
  }
  await label('<script>window.bad=true</script> '+('long '.repeat(22)));
  await page.hover('#spines [data-tab-key="2"]');
  assert.match(await page.textContent('#stack-detail'),/script.*long/);
  assert.equal(await page.locator('#stack script').count(),0);
  await page.mouse.move(10,220);
  await action('focus');
  await page.keyboard.press('Meta+Shift+j');
  await page.waitForSelector('#stack.peek');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#terminal>.shell-pane:not([hidden])').dataset.tabKey==='3');
  await action('desk');await selected(3);await settle();
  assert.equal(await page.getAttribute('#spines [data-tab-key="3"]','data-mark'),'▶');
  await action('focus');await page.keyboard.type('printf test');
  await page.waitForFunction(async()=>{
    const {term}=await import('./terminal.mjs');
    const b=term.buffer.active;
    return b.getLine(b.cursorY+b.baseY).translateToString(true).includes('printf test');
  });
  await page.keyboard.press('Control+u');
  await page.evaluate(async()=>{(await import('./terminal.mjs')).term.select(0,0,3);});
  await page.mouse.move(10,2);await page.hover('#stack-trigger');
  await page.waitForTimeout(390);assert.equal(await page.isVisible('#stack'),false);
  await page.evaluate(async()=>{(await import('./terminal.mjs')).term.clearSelection();});
  await page.click('#stack-trigger');await page.mouse.move(20,220);
  await page.waitForSelector('#stack.peek');await page.waitForTimeout(410);
  assert.equal(await page.isVisible('#stack'),true);
  await escape();await page.waitForSelector('#stack',{state:'hidden'});
  await action('desk');
  for(let i=5;i<=12;i++)await add('Test '+i);
  for(const id of machines){
    await change(id);await geometry(id,12,true);await selected(12);
    await page.mouse.move(10,220);await screenshot('full-'+id);
    const n=await resizes();
    await page.click('#stack-more');
    await page.waitForSelector('#stack.list');
    assert.equal(await page.locator('#spines button').count(),12);
    await page.click('#spines [data-tab-key="9"]');await selected(9);
    await page.click('#stack-more');await page.waitForSelector('#stack.list');
    await page.click('#spines [data-tab-key="12"]');await selected(12);
    assert.equal(await resizes(),n);
  }
  await send(1,'exit\r');
  await page.waitForFunction(()=>document.querySelector('#stack-count').textContent.startsWith('11')&&
    !document.querySelector('#spines [data-tab-key="1"]'));
  await selected(12);
  const n=await resizes();
  await action('show-stack');await page.waitForSelector('#stack',{state:'hidden'});
  await page.keyboard.press('Meta+Shift+j');await page.waitForSelector('#stack.list');
  await escape();await action('show-stack');await settle();
  assert.equal(await resizes(),n);
  assert.deepEqual(errors,[]);
  console.log('Long labels, keyboard, input, passive selection, pin, 12 tabs, overflow, exit and disabled art passed.');
}finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(win=>win.destroy()));
  await app.close();rmSync(dir,{recursive:true,force:true,maxRetries:3});
}
