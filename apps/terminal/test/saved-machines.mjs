// Isolated Electron integration: no installed app, real profile or agent sessions.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {_electron}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=mkdtempSync(join('/private/tmp','afterlight-machines-'));
writeFileSync(join(dir,'.zshrc'),"PROMPT='test> '\n");
const app=await _electron.launch({executablePath:createRequire(import.meta.url)('electron'),
  args:[join(root,'test/quiet.cjs'),'--mute-audio','--user-data-dir='+join(dir,'profile')],
  cwd:root,env:{HOME:dir,PATH:'/usr/bin:/bin:/usr/sbin:/sbin',LANG:'en_US.UTF-8'}});
try{
  const page=await app.firstWindow();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
  await page.evaluate(async()=>{
    const el=document.querySelector('#monitor');el.value='commodore-1702';await el.onchange();
  });
  await page.evaluate(()=>document.querySelector('#save-machine').click());
  await page.locator('#machine-name').fill('Playroom');
  await page.locator('#machine-folder').check();
  await page.locator('#machine-save-form button').click();
  await page.waitForFunction(()=>!document.querySelector('#machine-dialog').open);
  const records=await page.evaluate(()=>desktop.machinesList());
  assert.equal(records.length,1);
  assert.equal(records[0].cwd,dir);
  assert.equal(records[0].picture.model,'commodore-1702');
  assert.ok(!('cwd' in records[0].picture)&&!('label' in records[0].picture));
  await page.evaluate(r=>desktop.machinesSave('Playroom',false,r.picture),records[0]);
  const duplicate=await page.evaluate(()=>desktop.machinesList());
  assert.equal(duplicate.length,2);
  assert.notEqual(duplicate[0].id,duplicate[1].id);
  const next=app.waitForEvent('window');
  assert.equal(await page.evaluate(id=>desktop.machinesOpen(id),records[0].id),true);
  const opened=await next;
  await opened.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
  assert.deepEqual(await app.evaluate(({app})=>app.testLaunch),{cwd:dir,cols:40,rows:25});
  assert.equal(await opened.locator('#monitor').inputValue(),'commodore-1702');
  assert.equal(await opened.locator('#folder').textContent(),dir);
  assert.equal(await opened.title(),'Afterlight · Terminal');
  assert.ok((await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().map(w=>w.getTitle()))).includes('Afterlight — Playroom'));
  const file=JSON.parse(readFileSync(join(dir,'profile','saved-machines.json'),'utf8'));
  assert.equal(file.length,2);
  // The missing folder is offered for replacement, never silently substituted.
  const missing=join(dir,'missing'),replacement=join(dir,'replacement');mkdirSync(replacement);
  file[1].cwd=missing;writeFileSync(join(dir,'profile','saved-machines.json'),JSON.stringify(file));
  await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:0});});
  assert.equal(await page.evaluate(id=>desktop.machinesOpen(id),duplicate[1].id),false);
  await app.evaluate(({dialog},replacement)=>{
    dialog.showMessageBox=async()=>({response:1});
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[replacement]});
  },replacement);
  const replacementWindow=app.waitForEvent('window');
  assert.equal(await page.evaluate(id=>desktop.machinesOpen(id),duplicate[1].id),true);
  const replaced=await replacementWindow;
  await replaced.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
  assert.deepEqual(await app.evaluate(({app})=>app.testLaunch),{cwd:replacement,cols:40,rows:25});
  // Fit is computed against the receiving window before the first shell.
  const fit={...records[0].picture,grid:'fit'};
  await page.evaluate(picture=>desktop.machinesSave('Responsive',false,picture),fit);
  const fitRecord=(await page.evaluate(()=>desktop.machinesList())).find(x=>x.label==='Responsive');
  const fitWindow=app.waitForEvent('window');
  assert.equal(await page.evaluate(id=>desktop.machinesOpen(id),fitRecord.id),true);
  const fitted=await fitWindow;
  await fitted.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
  const fittedGrid=await fitted.evaluate(async()=>{const {term}=await import('./terminal.mjs');return {cols:term.cols,rows:term.rows};});
  assert.deepEqual(await app.evaluate(({app})=>app.testLaunch),{cwd:dir,...fittedGrid});
  await page.evaluate(id=>desktop.machinesDelete(id),duplicate[1].id);
  assert.equal((await page.evaluate(()=>desktop.machinesList())).length,2);
  assert.deepEqual(errors,[]);
  console.log('Saved machines: UI save, private folder, duplicate labels, initial 40 × 25 and Fit PTYs, missing folder and deletion passed.');
}finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(win=>win.destroy()));
  await app.close();rmSync(dir,{recursive:true,force:true});
}
