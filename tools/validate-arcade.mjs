import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createGame} from '../apps/afterlight-arcade/game.mjs';
import {PRESETS} from '../apps/afterlight-arcade/presets.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.CRT_BASE_URL||'http://127.0.0.1:8770',out=new URL('../apps/afterlight-arcade/results/',import.meta.url);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true}),checks=[],errors=[];
const check=(name,value)=>{assert(value,name);checks.push(name);console.log('PASS',name);};
const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));
const report={created:new Date().toISOString(),browser:browser.version(),checks,errors,physicalCalibration:false,note:'Headless Chromium, controlled clock; implementation and UI checks, no GPU performance or physical-panel claims.'};
const ready=(p=page)=>p.waitForFunction(()=>window.arcadeTest&&!arcadeTest.state().loading);
async function clock(p){await p.clock.install({time:new Date('2026-09-18T12:00:00Z')});await p.clock.pauseAt(new Date('2026-09-18T12:00:01Z'));}
const snap=()=>page.evaluate(()=>arcadeTest.snapshot());
async function settings(){if(!await page.locator('#settings').isVisible())await page.locator('#settings-button').click();}
async function close(){if(await page.locator('#settings').isVisible())await page.locator('#close-settings').click();}
async function play(){await close();await ready();await page.locator('#start').click();await ready();await page.clock.runFor(80);await ready();await page.clock.runFor(40);}
async function look(i){await settings();await page.locator('.preset').nth(i).click();await ready();await close();}
async function advanced(){await settings();if(!await page.locator('details').getAttribute('open'))await page.locator('summary').click();}
try{
 await clock(page);await page.goto(base+'/apps/afterlight-arcade/?test');await ready();
 check('Baked monitor initializes through temporal CRT API',await page.evaluate(()=>arcadeTest.state().output==='crt'&&arcadeTest.state().monitor==='commodore-1702'));
 check('Settings hidden by default',!await page.locator('#settings').isVisible());check('Modern game overlay absent',await page.locator('#overlay').count()===0);
 await page.locator('#start').focus();check('Action focus belongs to raster menu',await page.evaluate(()=>arcadeTest.state().menu.focused));await page.keyboard.press('Enter');await page.clock.runFor(80);check('Enter starts the game',await page.evaluate(()=>arcadeTest.state().running));
 await page.keyboard.press('Escape');check('Escape pauses and opens modal settings',await page.locator('#settings').isVisible()&&await page.evaluate(()=>!arcadeTest.state().running));await page.keyboard.press('Escape');check('Escape closes settings and restores arena focus',await page.evaluate(()=>!document.querySelector('#settings').open&&document.activeElement.id==='arena'));
 for(const mode of ['invaders','flyer']){
  await page.locator(`[data-game="${mode}"]`).click();await ready();await play();
  await page.keyboard.down('ArrowRight');await page.keyboard.down('Space');if(mode==='flyer')await page.keyboard.down('ArrowDown');await page.clock.runFor(250);await page.keyboard.up('ArrowRight');await page.keyboard.up('Space');await page.keyboard.up('ArrowDown');
  let g=await snap();check(mode+': keyboard motion and fire',g.player.x>(mode==='flyer'?62:192)&&g.shots.length>0);if(mode==='flyer')check('Flyer vertical motion',g.player.y>133);
  await page.keyboard.press('KeyX');await page.clock.runFor(40);check(mode+': nova works',(await snap()).novas===2);await page.keyboard.press('KeyP');const paused=await snap();await page.clock.runFor(500);assert.deepEqual(await snap(),paused);check(mode+': picture animation does not advance paused game',true);
  for(let i=0;i<PRESETS[mode].length;i++){
   await look(i);check(mode+': '+PRESETS[mode][i].name+' initializes',await page.evaluate(()=>arcadeTest.state().output==='crt'));assert.deepEqual(await snap(),paused);
   if(PRESETS[mode][i].phosphor!=='rgb'){
    const samples=await page.evaluate(()=>arcadeTest.lightSamples()),tint={green:[.28,1,.4],amber:[1,.48,.1],white:[.85,.95,1]}[PRESETS[mode][i].phosphor];
    const error=Math.max(...samples.source.flatMap((rgb,j)=>tint.map((t,c)=>Math.abs(samples.tinted[j][c]-(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)*t))));
    check(PRESETS[mode][i].phosphor+' phosphor matches CPU luminance mapping',error<.00001);
   }
   await page.locator('#arena').screenshot({path:new URL(`${mode}-${i+1}.png`,out).pathname});
  }
  check(mode+': every look preserves full game state',true);
  await settings();await page.locator('#output').selectOption('native');await ready();await page.locator('#output').selectOption('crt');await ready();assert.deepEqual(await snap(),paused);check(mode+': output changes preserve state',true);
  await close();await play();check(mode+': resume advances simulation',(await snap()).tick>paused.tick);await page.evaluate(()=>window.dispatchEvent(new Event('blur')));check(mode+': blur pauses',await page.evaluate(()=>!arcadeTest.state().running));await play();await page.clock.fastForward(1000);check(mode+': stalls pause',await page.evaluate(()=>!arcadeTest.state().running));
  await settings();await page.locator('#restart').click();await ready();await look(0);await page.screenshot({path:new URL(`${mode}-desktop.png`,out).pathname,fullPage:true});
 }
 // The exact same source and phosphor history, with only the surface clock changed.
 const pictureAt=t=>page.evaluate(time=>{arcadeTest.at(time);return document.querySelector('#crt').toDataURL();},t);
 const frozen=await snap();check('Rolling brightness changes held image at two fixed times',(await pictureAt(0))!==(await pictureAt(2)));assert.deepEqual(await snap(),frozen);check('Surface effect time is independent of source ticks',true);
 await settings();await page.locator('#motion').uncheck();await close();check('Motion off removes time-varying illumination',(await pictureAt(0))===(await pictureAt(2)));
 await settings();await page.locator('#motion').check();await page.locator('#quality').selectOption('3');check('High cabinet detail uses full bake dimensions',await page.evaluate(async()=>{const id=arcadeTest.state().monitor,manifest=await (await fetch('/lib/crt/cabinets/assets/'+id+'/manifest.json')).json(),c=document.querySelector('#crt');return c.width===manifest.bake.output[0]&&c.height===manifest.bake.output[1];}));await page.locator('#quality').selectOption('2');
 await advanced();await page.locator('#decay').fill('1');await page.locator('#decay').dispatchEvent('change');await ready();check('Afterglow clamps to supported minimum',await page.locator('#decay').inputValue()==='2');await page.locator('#decay').fill('0');await page.locator('#decay').dispatchEvent('change');await ready();check('Afterglow can be disabled',await page.evaluate(()=>arcadeTest.state().output==='crt'));
 await page.locator('#frame').uncheck();check('Bare display remains available',await page.locator('body').evaluate(b=>b.classList.contains('no-frame')));await page.locator('#frame').check();await close();
 for(const mode of ['invaders','flyer']){
  await page.locator(`[data-game="${mode}"]`).click();await ready();const dying=createGame(mode);dying.lives=1;dying.invulnerable=0;dying.hostile=[{...dying.player,vx:0,vy:0}];await page.evaluate(g=>arcadeTest.load(g),dying);await ready();await play();check(mode+': pixel game over',(await snap()).state==='lost'&&await page.evaluate(()=>arcadeTest.state().menu.action==='PLAY AGAIN'));await page.locator('#arena').screenshot({path:new URL(`${mode}-game-over.png`,out).pathname});await play();check(mode+': replay restores lives',(await snap()).lives===3);
  const winning=createGame(mode);if(mode==='invaders'){winning.wave=3;winning.enemies=[];}else{winning.bossSpawned=true;winning.enemies=[{x:310,y:126,hp:1,maxHp:90,type:'boss'}];winning.shots=[{x:310,y:126,vx:0,vy:0}];}await page.evaluate(g=>arcadeTest.load(g),winning);await ready();await play();check(mode+': pixel victory menu',(await snap()).state==='won');await page.locator('#arena').screenshot({path:new URL(`${mode}-victory.png`,out).pathname});
 }
 await settings();await page.locator('#auto').click();await close();await play();await page.clock.runFor(300);check('Auto fire remains available',(await snap()).shots.length>0);
 await page.evaluate(()=>arcadeTest.loseContext());await page.clock.runFor(50);check('Graphics failure falls back to clean source',await page.evaluate(()=>arcadeTest.state().output==='native'));await play();check('Game continues after context loss',await page.evaluate(()=>arcadeTest.state().running));
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});mobile.on('pageerror',e=>errors.push(e.message));await clock(mobile);await mobile.goto(base+'/apps/afterlight-arcade/?game=flyer&look=glacier&test');await ready(mobile);check('Deep-linked monitor and look load',await mobile.evaluate(()=>arcadeTest.state().look==='glacier'&&arcadeTest.state().monitor==='ibm-5153'));await mobile.screenshot({path:new URL('mobile.png',out).pathname,fullPage:true});await mobile.locator('#start').tap();await mobile.clock.runFor(100);
 const box=await mobile.locator('#arena').boundingBox(),expected=await mobile.evaluate(()=>arcadeTest.sourcePoint(.6,.5));await mobile.locator('#arena').dispatchEvent('pointermove',{clientX:box.x+box.width*.6,clientY:box.y+box.height*.5,pointerType:'touch'});await mobile.clock.runFor(50);check('Touch maps through curved tube into game coordinates',await mobile.evaluate(x=>Math.abs(arcadeTest.snapshot().player.x-x)<1,expected[0]*384));await mobile.locator('#nova').tap();await mobile.clock.runFor(40);check('Touch nova works',await mobile.evaluate(()=>arcadeTest.snapshot().novas===2));
 for(const width of [320,390,768]){await mobile.setViewportSize({width,height:900});check(width+'px layout has no overflow',await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}await mobile.locator('#settings-button').tap();check('Touch settings open as modal',await mobile.locator('#settings').isVisible());await mobile.close();
 const reduced=await browser.newPage({reducedMotion:'reduce'});await reduced.goto(base+'/apps/afterlight-arcade/?test');await ready(reduced);check('Reduced motion disables rolling animation',await reduced.locator('#motion').isChecked()===false);await reduced.close();
 const unsupported=await browser.newPage();await unsupported.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args);};});await unsupported.goto(base+'/apps/afterlight-arcade/?test');await ready(unsupported);check('Missing WebGL falls back',await unsupported.evaluate(()=>arcadeTest.state().output==='native'));await unsupported.close();
 const missing=[];await page.route(base+'/_arcade_package/**',async route=>{let path=new URL(route.request().url()).pathname.slice('/_arcade_package/'.length);if(path.endsWith('/'))path+='index.html';try{const body=await readFile(new URL('../.build/color-share/'+path,import.meta.url));await route.fulfill({status:200,body,contentType:{js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',json:'application/json',md:'text/plain'}[path.split('.').at(-1)]||'application/octet-stream'});}catch{missing.push(path);await route.fulfill({status:404,body:'Missing'});}});
 await page.goto(base+'/_arcade_package/apps/afterlight-arcade/?game=flyer&test');await ready();check('Scoped runtime renders packaged monitor',await page.evaluate(()=>arcadeTest.state().output==='crt'));await look(4);check('Packaged alternate cabinet and phosphor load',await page.evaluate(()=>arcadeTest.state().monitor==='ibm-5153'&&arcadeTest.state().picture.phosphor==='white'));check('No missing packaged files',missing.length===0);
 await page.goto(base+'/apps/afterlight-arcade/');await page.waitForFunction(()=>document.querySelector('#arena').classList.contains('crt-active'));check('Normal URL has no test harness',await page.evaluate(()=>!window.arcadeTest));check('No browser errors',errors.length===0);report.pass=true;
}catch(error){report.pass=false;report.failure=error.stack;throw error;}
finally{report.sourceSha256={};for(const file of await readdir(new URL('../apps/afterlight-arcade/',import.meta.url)))if(/\.(mjs|html|css)$/.test(file))report.sourceSha256[file]=createHash('sha256').update(await readFile(new URL('../apps/afterlight-arcade/'+file,import.meta.url))).digest('hex');await writeFile(new URL('browser-validation.json',out),JSON.stringify(report,null,2)+'\n');await browser.close();}
