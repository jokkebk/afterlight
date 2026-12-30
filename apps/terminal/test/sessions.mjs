// Cross-window integration in a temporary Electron profile and home.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {_electron}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=mkdtempSync(join('/private/tmp','afterlight-sessions-'));
writeFileSync(join(dir,'.zshrc'),"PROMPT='test> '\n");
const app=await _electron.launch({executablePath:createRequire(import.meta.url)('electron'),
  args:[join(root,'test/quiet.cjs'),'--mute-audio','--user-data-dir='+join(dir,'profile')],
  cwd:root,env:{HOME:dir,PATH:'/usr/bin:/bin:/usr/sbin:/sbin',LANG:'en_US.UTF-8'}});
try{
  const first=await app.firstWindow();first.setDefaultTimeout(15000);
  const errors=[];first.on('pageerror',error=>errors.push(error.message));
  await first.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
  await first.evaluate(async()=>{
    const {machine}=await import('./machine.mjs');
    const {factory}=await import('./themes.mjs');
    const picture=machine({model:'commodore-1702',mode:'1',grid:'auto',
      ...factory('commodore-1702'),view:'desk',graphics:true});
    await desktop.machinesSave('Playroom',false,picture);
  });
  const saved=(await first.evaluate(()=>desktop.machinesList()))[0];
  const waiting=app.waitForEvent('window');
  await first.evaluate(id=>desktop.machinesOpen(id),saved.id);
  const second=await waiting;second.setDefaultTimeout(15000);
  second.on('pageerror',error=>errors.push(error.message));
  await second.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
  await second.evaluate(()=>document.querySelector('#new-tab').click());
  await second.waitForFunction(()=>document.querySelectorAll('#terminal>.shell-pane').length===2&&document.querySelector('#status').textContent==='Shell');
  const secondGroup=(await second.evaluate(()=>desktop.sessionsWatch(true))).find(g=>g.label.startsWith('Playroom'));
  const firstTab=secondGroup.tabs.find(t=>t.key===1);
  assert.equal(await second.evaluate(t=>desktop.sessionFolder(t.key,t.serial+1),firstTab),undefined);
  // Shell-supplied title text must remain text in the cross-window picker.
  await second.evaluate(t=>desktop.input(t.key,t.serial,"printf '\\033]0;<b>Review</b>\\007'\r"),firstTab);
  await first.evaluate(()=>document.querySelector('#all-sessions').click());
  await first.waitForFunction(()=>document.querySelector('#sessions-list').textContent.includes('<b>Review</b>'));
  assert.equal(await first.locator('#sessions-list b').count(),0);
  await second.evaluate(t=>desktop.input(t.key,t.serial,"printf '\\033]0;Logs\\007\\007output\\n'\r"),firstTab);
  await first.waitForFunction(()=>document.querySelectorAll('#sessions-list .session-entry').length===3);
  await first.waitForFunction(()=>document.querySelector('#sessions-list').textContent.includes('Logs')&&
    document.querySelector('#sessions-list').textContent.includes('Unread output')&&document.querySelector('#sessions-list').textContent.includes('Bell'));
  assert.equal(await first.locator('#sessions-list .session-group').count(),2);
  assert.equal(await first.locator('#sessions-list img').count(),2);
  assert.match(await first.locator('#sessions-list').innerText(),/Playroom/);
  assert.ok(await first.locator('#sessions-list .session-entry').evaluateAll(entries=>
    entries.every(e=>getComputedStyle(e).backgroundImage.includes('linear-gradient'))));
  await second.evaluate(()=>document.querySelector('#rename-session').click());
  await second.fill('#session-name','Migration review');
  await second.press('#session-name','Enter');
  await first.waitForFunction(()=>document.querySelector('#sessions-list').textContent.includes('Migration review'));
  await first.locator('#sessions-search').fill('migration');
  assert.equal(await first.locator('#sessions-list .session-entry').count(),1);
  await first.locator('#sessions-search').fill('');
  if(process.env.SESSIONS_SCREENSHOT)await first.screenshot({path:process.env.SESSIONS_SCREENSHOT});
  await first.locator('#sessions-search').fill('Playroom');
  assert.equal(await first.locator('#sessions-list .session-entry').count(),2);
  await first.locator('#sessions-plain').check();
  assert.equal(await first.locator('#sessions-dialog.plain').count(),1);
  await first.locator('#sessions-search').press('ArrowDown');
  assert.equal(await first.evaluate(()=>document.activeElement.className),'session-entry');
  const groups=await first.evaluate(()=>desktop.sessionsWatch(true));
  const group=groups.find(g=>g.label.startsWith('Playroom'));
  assert.equal(group.tabs.length,2);
  const target=group.tabs.find(t=>t.key===1);
  const before=await app.evaluate(({app})=>({resizes:app.testResizeCount,launch:app.testLaunch}));
  // Exercise restoring a minimized window without relying on desktop focus in CI.
  await app.evaluate(async({BrowserWindow})=>{
    const win=BrowserWindow.getAllWindows().find(w=>w.getTitle().includes('Playroom'));
    win.minimize();
    for(let i=0;i<100&&!win.isMinimized();i++)await new Promise(resolve=>setTimeout(resolve,20));
    if(!win.isMinimized())throw Error('Window did not minimize');
  });
  await first.locator('#sessions-list .session-entry').first().press('Enter');
  await second.waitForFunction(()=>document.querySelector('#terminal>.shell-pane:not([hidden])').dataset.tabKey==='1');
  await first.waitForFunction(async()=>{
    const groups=await desktop.sessionsWatch(true),tab=groups.find(g=>g.label.startsWith('Playroom'))?.tabs.find(t=>t.key===1);
    return tab&&!tab.unread&&!tab.attention;
  });
  assert.equal(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.getTitle().includes('Playroom')).isMinimized()),false);
  const after=await app.evaluate(({app})=>({resizes:app.testResizeCount,launch:app.testLaunch}));
  assert.deepEqual(after,before);
  await second.evaluate(()=>document.querySelector('#deck').classList.add('shown'));
  await second.click('#stack-trigger',{button:'right'});
  await second.fill('#session-name','Build history');
  await second.press('#session-name','Enter');
  await first.evaluate(()=>document.querySelector('#all-sessions').click());
  await first.fill('#sessions-search','Logs');
  await first.waitForFunction(()=>document.querySelector('#sessions-list').textContent.includes('Build history'));
  await first.click('#sessions-close');
  await second.evaluate(t=>desktop.input(t.key,t.serial,'exit\r'),target);
  await second.waitForFunction(()=>document.querySelector('#end').textContent==='Restart shell');
  await second.evaluate(()=>document.querySelector('#end').click());
  await second.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
  assert.equal(await first.evaluate(x=>desktop.sessionsFocus(x.id,x.key,x.serial),{id:group.id,key:target.key,serial:target.serial}),false);
  await first.waitForFunction(async()=>{
    const groups=await desktop.sessionsWatch(true),tab=groups.find(g=>g.label.startsWith('Playroom'))?.tabs.find(t=>t.key===1);
    return tab&&tab.serial>1&&tab.mode==='live'&&tab.name==='Build history'&&!tab.title;
  });
  await first.evaluate(()=>document.querySelector('#all-sessions').click());
  await first.waitForFunction(()=>document.querySelectorAll('#sessions-list .session-group').length===2);
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.getTitle().includes('Playroom')).destroy());
  await first.waitForFunction(()=>document.querySelectorAll('#sessions-list .session-group').length===1);
  assert.equal(await first.evaluate(x=>desktop.sessionsFocus(x.id,x.key,x.serial),{id:group.id,key:target.key,serial:target.serial}),false);
  assert.deepEqual(errors,[]);
  console.log('Sessions: grouping, search, keyboard focus, title/unread/bell, restart, minimized and closed windows, zero PTY resizes passed.');
}finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(win=>win.destroy()));
  await app.close();rmSync(dir,{recursive:true,force:true});
}
