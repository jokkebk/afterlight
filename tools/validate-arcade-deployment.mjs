// Verify the scoped release over public HTTPS, then exercise its live menus.
import assert from 'node:assert/strict';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin='https://joonaspihlajamaa.com/share/crt/';
const release=new URL('../.build/arcade-release/',import.meta.url);
const report={created:new Date().toISOString(),url:origin+'apps/afterlight-arcade/',files:[],checks:[],errors:[]};
const hash=b=>createHash('sha256').update(b).digest('hex');
const check=(name,value)=>{assert(value,name);report.checks.push(name);console.log('PASS',name);};
async function files(dir,prefix='') {const result=[];for(const entry of await readdir(dir,{withFileTypes:true})){const name=prefix+entry.name;if(entry.isDirectory())result.push(...await files(new URL(entry.name+'/',dir),name+'/'));else result.push(name);}return result;}
let browser;
try{
  const releasedFiles=await files(release);
  for(const path of releasedFiles){
    const expected=hash(await readFile(new URL(path,release)));
    const response=await fetch(origin+path+'?release='+expected.slice(0,12));assert(response.ok,`${path}: HTTP ${response.status}`);
    assert.equal(hash(Buffer.from(await response.arrayBuffer())),expected,path+' matches release');
    report.files.push({path,sha256:expected,status:response.status});
  }
  check('All '+releasedFiles.length+' published files match the validated release',report.files.length===releasedFiles.length);
  browser=await chromium.launch({headless:true});report.browser=browser.version();
  const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>report.errors.push(e.message));page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url());});
  await page.clock.install({time:new Date('2026-09-18T12:00:00Z')});await page.clock.pauseAt(new Date('2026-09-18T12:00:01Z'));
  await page.goto(report.url+'?test&release='+Date.now());await page.waitForFunction(()=>window.arcadeTest&&!arcadeTest.state().loading);
  check('Live settings are hidden by default',!await page.locator('#settings').isVisible());
  for(const mode of ['invaders','flyer']){
    await page.locator(`[data-game="${mode}"]`).click();await page.waitForFunction(()=>!arcadeTest.state().loading);await page.locator('#settings-button').click();
    for(let i=0;i<5;i++){await page.locator('.preset').nth(i).click();await page.waitForFunction(()=>!arcadeTest.state().loading);check(mode+' live preset '+(i+1)+' uses CRT',await page.evaluate(()=>arcadeTest.state().output==='crt'));}
    await page.locator('#close-settings').click();
    await page.locator('#start').focus();await page.keyboard.press('Enter');await page.clock.runFor(100);check(mode+' live pixel menu launches',await page.evaluate(()=>arcadeTest.state().running&&arcadeTest.snapshot().tick>0));
    await page.keyboard.press('KeyP');check(mode+' live pause remains in screen',await page.evaluate(()=>arcadeTest.state().menu.title==='PAUSED'&&!document.querySelector('#overlay')));
    const ended=await page.evaluate(()=>arcadeTest.snapshot());ended.state='lost';ended.lives=0;await page.evaluate(g=>arcadeTest.load(g),ended);await page.waitForFunction(()=>!arcadeTest.state().loading);
    check(mode+' live game-over offers Play again',await page.evaluate(()=>arcadeTest.state().menu.action==='PLAY AGAIN'));
    await page.locator('#start').click();await page.waitForFunction(()=>!arcadeTest.state().loading);await page.clock.runFor(80);check(mode+' live replay resets lives',await page.evaluate(()=>arcadeTest.snapshot().lives===3&&arcadeTest.state().running));
  }
  const studio=await fetch(origin+'cabinets/?release='+Date.now());check('Live studio links to the arcade',(await studio.text()).includes('href="../apps/afterlight-arcade/"'));
  await page.goto(report.url);await page.waitForFunction(()=>document.querySelector('#arena').classList.contains('crt-active'));check('Normal live URL renders without a test harness',await page.evaluate(()=>!window.arcadeTest));
  check('No live browser errors or missing assets',report.errors.length===0);report.pass=true;
} catch(error){report.pass=false;report.failure=error.stack;throw error;}
finally{await browser?.close();await writeFile(new URL('../apps/afterlight-arcade/results/deployment-validation.json',import.meta.url),JSON.stringify(report,null,2)+'\n');}
