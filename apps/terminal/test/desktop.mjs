// Optional desktop integration check. Never start an agent or use the system clipboard.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,mkdirSync,readFileSync,renameSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const { _electron }=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=mkdtempSync(join('/private/tmp','afterlight-desktop-'));
writeFileSync(join(dir,'.zshrc'),"PROMPT='test> '\n");
const binary=process.env.AFTERLIGHT_EXECUTABLE;
const app=await _electron.launch({executablePath:binary||createRequire(import.meta.url)('electron'),
  args:[...(binary?[]:[join(root,'test/quiet.cjs')]),'--mute-audio','--user-data-dir='+join(dir,'profile'),
    ...(process.argv.includes('--retina')?['--force-device-scale-factor=2']:[])],
  cwd:binary?dir:root,env:{HOME:dir,PATH:'/usr/bin:/bin:/usr/sbin:/sbin',LANG:'en_US.UTF-8'}});
try{
  const page=await app.firstWindow();
  if(binary)await app.evaluate(({app,BrowserWindow})=>{
    app.dock?.hide();
    function hide(win){
      win.webContents.setBackgroundThrottling(false);
      win.show=()=>{};
      win.hide();
    }
    app.on('browser-window-created',(_,win)=>hide(win));
    BrowserWindow.getAllWindows().forEach(hide);
  });
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const shown=async text=>page.waitForFunction(async text=>{
    const {term}=await import('./terminal.mjs');
    const b=term.buffer.active;
    return Array.from({length:term.rows},(_,i)=>b.getLine(b.viewportY+i)?.translateToString(true)).join('\n').includes(text);
  },text);
  const prompt=()=>page.waitForFunction(async()=>{
    const {term}=await import('./terminal.mjs');
    const b=term.buffer.active;
    return b.getLine(b.baseY+b.cursorY)?.translateToString(true)==='test>'&&b.cursorX===6;
  });
  const command=async line=>{
    await prompt();
    await page.keyboard.insertText(line);
    await page.keyboard.press('Enter');
  };
  const shell=async()=>page.waitForFunction(()=>document.querySelector('#status').textContent==='Shell');
  const key=name=>page.locator('[data-key="'+name+'"]').first().click();
  await page.waitForFunction(()=>document.querySelector('#screen').dataset.raster);
  // This hidden window otherwise starts in low-power background mode.
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await page.mouse.move(240,3);
  await page.click('#pin');
  assert.equal(await page.evaluate(()=>typeof window.require),'undefined');
  assert.equal(await page.evaluate(()=>window.desktop.start('arbitrary',80,24)),false);
  assert.equal(await page.evaluate(async()=>(await fetch('./main.cjs')).status),404);
  assert.equal(await page.locator('#folder').textContent(),dir);
  await shell();
  await prompt();
  assert.equal(await page.locator('#launch,#more').count(),0);
  await page.click('#session-toggle');
  assert.ok(await page.isVisible('#folder')&&await page.isVisible('#end')&&await page.isHidden('#video'));
  await page.click('#display-toggle');
  assert.ok(await page.isVisible('#video')&&await page.isVisible('#grid')&&await page.isHidden('#folder'));
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#options')&&await page.isVisible('#clean'));
  await page.waitForFunction(()=>!document.querySelector('#explorer').open&&document.activeElement.tagName==='TEXTAREA');
  // The unpinned controls never resize the PTY and vanish on input.
  await page.click('#pin');
  // Native save is confined to this test's temporary home. Verify that a
  // second export after changing terminal text is byte-for-byte identical.
  const path=join(dir,'sample.png');
  await app.evaluate(({dialog},path)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:path});},path);
  await page.evaluate(()=>document.querySelector('#save-card').click());
  await page.waitForFunction(()=>!document.querySelector('#save-card').disabled);
  const first=readFileSync(path);
  renameSync(path,join(dir,'first.png'));
  const {readCard}=await import('../machine.mjs');
  assert.equal(readCard(first).model,'terminal-74');
  // Exercise the real Electron ClipboardItem without changing the general clipboard.
  await app.evaluate(({clipboard})=>{
    clipboard.write=async items=>{
      const blob=await items[0].getType('image/png');
      globalThis.copiedMachine=Buffer.from(await blob.arrayBuffer());
    };
  });
  await page.evaluate(()=>document.querySelector('#copy-card').click());
  await page.waitForFunction(()=>!document.querySelector('#copy-card').disabled);
  assert.match(await page.textContent('#card-status'),/Picture copied/);
  assert.deepEqual(Buffer.from(await app.evaluate(()=>globalThis.copiedMachine.toString('base64')),'base64'),first);
  await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    await new Promise(done=>term.write('\x1b[?1049hPRIVATE SCREEN',done));
    document.querySelector('#save-card').click();
  });
  await page.waitForFunction(()=>!document.querySelector('#save-card').disabled);
  assert.deepEqual(readFileSync(path),first);
  await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    await new Promise(done=>term.write('\x1b[?1049l',done));
    const el=document.querySelector('#monitor');
    el.value='commodore-1702';await el.onchange();
  });
  await page.waitForFunction(()=>document.body.dataset.front==='commodore-1702');
  for(const [eventType,accept] of [['drop',false],['paste',false],['paste',true],['drop',true]]){
    await page.evaluate(async({eventType,b64})=>{
      const transfer=new DataTransfer();
      let blob=new Blob([Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0))],{type:'image/png'});
      if(eventType==='paste'){
        const bitmap=await createImageBitmap(blob);
        const canvas=new OffscreenCanvas(bitmap.width,bitmap.height);
        canvas.getContext('2d').drawImage(bitmap,0,0);
        bitmap.close();
        blob=await canvas.convertToBlob();
      }
      transfer.items.add(new File([blob],'sample.png',{type:blob.type}));
      if(eventType==='paste'){
        const el=document.querySelector('textarea');
        el.focus();
        let received=false;
        el.addEventListener('paste',()=>received=true,{once:true});
        const event=new ClipboardEvent('paste',{clipboardData:transfer,bubbles:true,cancelable:true});
        el.dispatchEvent(event);
        if(!received||event.defaultPrevented)throw Error('Paste intercepted');
      }
      else window.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer}));
    },{eventType,b64:first.toString('base64')});
    await page.waitForSelector('#card-offer');
    assert.match(await page.textContent('#card-machine'),/Terminal 74/);
    if(eventType==='paste')assert.equal(await page.evaluate(()=>document.activeElement.tagName),'TEXTAREA');
    await page.click(accept?'#card-apply':'#card-keep');
    await page.waitForFunction(()=>!document.querySelector('#open-card').disabled);
    assert.equal(await page.isVisible('#card-offer'),false);
    assert.equal(await page.getAttribute('body','data-front'),accept?'terminal-74':'commodore-1702');
  }
  const normal=await page.evaluate(async()=>{
    const data=new DataTransfer(),el=document.querySelector('textarea');
    const canvas=new OffscreenCanvas(400,360);
    canvas.getContext('2d').fillRect(0,0,400,360);
    data.items.add(new File([await canvas.convertToBlob()],'screenshot.png',{type:'image/png'}));
    let received=false;
    el.addEventListener('paste',()=>received=true,{once:true});
    const event=new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true});
    el.dispatchEvent(event);
    return {received,cancelled:event.defaultPrevented};
  });
  assert.deepEqual(normal,{received:true,cancelled:false});
  await page.waitForFunction(()=>!document.querySelector('#open-card').disabled);
  assert.equal(await page.isVisible('#card-offer'),false);
  assert.equal(await page.isVisible('#notice'),false);
  // A raw-mode shell application must receive Ctrl+V (SYN, 0x16).
  await command('stty raw -echo; printf "RAW-%s" ready; code=$(dd bs=1 count=1 2>/dev/null | od -An -tu1); stty sane; printf "CTRL-%s\\n" "$code"');
  await shown('RAW-ready');
  await page.keyboard.press('Control+v');
  await page.waitForFunction(async()=>{
    const {term}=await import('./terminal.mjs'),b=term.buffer.active;
    return Array.from({length:term.rows},(_,i)=>b.getLine(b.viewportY+i)?.translateToString(true)).some(line=>/CTRL-\s*22/.test(line));
  });
  await prompt();
  console.log('Machine copy, paste, isolation, cancel, drop, ordinary image paste and raw Ctrl+V passed');
  const original=await page.textContent('#size');
  await page.mouse.move(360,285);
  await page.keyboard.press('k');await page.keyboard.press('Control+u');
  await page.waitForSelector('#deck',{state:'hidden'});
  await page.mouse.move(320,2);
  await page.waitForSelector('#deck');
  assert.equal(await page.textContent('#size'),original);
  // An unpinned Direct Text session must offer a way back without a hotkey.
  const view=()=>page.getAttribute('body','data-view');
  await page.click('#clean');
  assert.equal(await view(),'clean');
  await page.mouse.move(380,310);
  await page.waitForTimeout(800);
  assert.ok(await page.isVisible('#back-crt'));
  await page.click('#back-crt');
  assert.equal(await view(),'desk');
  assert.ok(await page.isHidden('#back-crt'));
  await page.waitForFunction(()=>document.activeElement.tagName==='TEXTAREA');
  await page.mouse.move(320,3);
  await page.click('#pin');
  await page.click('#flat');
  const shape=()=>page.evaluate(()=>{
    const canvas=document.querySelector('#screen'),r=canvas.getBoundingClientRect();
    return {width:canvas.width,height:canvas.height,css:r.width,top:r.top,dpr:devicePixelRatio,
      raster:canvas.dataset.raster,gl:canvas.getContext('webgl2').getError()};
  });
  const direct=await shape();
  assert.equal(direct.raster,direct.width+' × '+direct.height);
  assert.equal(direct.width,Math.round(direct.css*direct.dpr));
  assert.ok(direct.top>=60,'pin should leave all terminal rows accessible');
  await page.keyboard.press('Meta+0');
  assert.equal(await view(),'clean');
  await page.keyboard.press('Meta+0');
  assert.equal(await view(),'flat');
  await page.click('#clean');await page.click('#view-options');
  assert.ok(await page.isHidden('#zoom'));
  assert.match(await page.textContent('#clean'),/Back to CRT/);
  await page.click('#clean');
  assert.equal(await view(),'flat');
  const nativeView=label=>app.evaluate(({BrowserWindow,Menu},label)=>{
    const menu=Menu.getApplicationMenu().items.find(item=>item.label==='View');
    menu.submenu.items.find(item=>item.label===label).click(null,BrowserWindow.getAllWindows()[0]);
  },label);
  await nativeView('Toggle Direct Text');
  await page.waitForFunction(()=>document.body.dataset.view==='clean');
  await nativeView('Monitor');
  await page.waitForFunction(()=>document.body.dataset.view==='tube');
  await page.keyboard.press('Meta+0');await page.keyboard.press('Meta+1');
  assert.equal(await view(),'desk');
  await page.click('#flat');
  assert.equal(await page.textContent('#size'),original);
  await prompt();
  await page.click('#explore');
  assert.equal(await page.locator('.tile').count(),9);
  await page.locator('.tile').nth(3).click();
  await page.click('#ex-apply');
  assert.equal(await page.getAttribute('#explore','data-color'),'green');
  await page.click('#explore');await page.locator('.tile').nth(1).click();await page.click('#ex-apply');
  await page.click('#focus');
  await page.click('#view-options');
  await page.selectOption('#quality','eco');
  const economy=await shape();
  await page.selectOption('#quality','fine');
  const fine=await shape();
  assert.equal(fine.gl,0);
  assert.ok(fine.width>economy.width&&fine.raster!==economy.raster);
  await page.selectOption('#quality','auto');
  await page.waitForFunction(()=>document.querySelector('#meter').textContent.includes('CPU'));
  await page.click('#view-options');
  await page.click('#desk');
  await command('export TAB_TOKEN=first');
  await command('sleep 0.3; printf "BACKGROUND-%s\\n" "$TAB_TOKEN"');
  await app.evaluate(({BrowserWindow,Menu})=>{
    const item=Menu.getApplicationMenu().items.find(item=>item.label==='Session');
    item.submenu.items.find(item=>item.label==='New tab').click(null,BrowserWindow.getAllWindows()[0]);
  });
  await page.waitForFunction(()=>document.querySelectorAll('#terminal>.shell-pane').length===2);
  await shell();await prompt();
  await command('printf "SECOND-%s\\n" "${TAB_TOKEN:-isolated}"');
  await shown('SECOND-isolated');
  await command('export TAB_TOKEN=second');
  await prompt();
  await page.keyboard.press('Control+Shift+Tab');
  await shown('BACKGROUND-first');
  await command('printf "ORIGINAL-%s\\n" "$TAB_TOKEN"');
  await shown('ORIGINAL-first');
  await page.keyboard.press('Control+Tab');
  await command('printf "RETURN-%s\\n" "$TAB_TOKEN"');
  await shown('RETURN-second');
  // Exceed the browser's active WebGL context quota before garbage collection.
  for(let i=0;i<40;i++)await page.keyboard.press('Control+Tab');
  await shown('RETURN-second');
  assert.ok(await page.locator('#terminal canvas').count()>0);
  assert.equal(await page.evaluate(()=>document.querySelector('#screen').getContext('webgl2').isContextLost()),false);
  await prompt();
  await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:0});});
  await page.locator('.close-tab').last().click();
  assert.equal(await page.locator('#terminal>.shell-pane').count(),2);
  await page.waitForFunction(()=>document.activeElement.tagName==='TEXTAREA');
  await command('exit 0');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.endsWith('exit 0'));
  await page.locator('.close-tab').last().click();
  await page.waitForFunction(()=>document.querySelectorAll('#terminal>.shell-pane').length===1);
  await prompt();
  await page.click('#new-tab');await shell();
  await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1});});
  await page.locator('.close-tab').last().click();
  await page.waitForFunction(()=>document.querySelectorAll('#terminal>.shell-pane').length===1);
  await shown('ORIGINAL-first');
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].emit('enter-full-screen'));
  await page.waitForSelector('#deck',{state:'hidden'});
  await page.mouse.move(240,3);
  await page.click('#pin');
  await command('printf "START-%s\\n" "$PWD"');
  await shown('START-'+dir);
  await command('printf "\\033[2J\\033[10;24H\\033[1;92mAFTERLIGHT TERMINAL TEST\\033[0m\\n"');
  await shown('AFTERLIGHT TERMINAL TEST');
  // An opaque scrolling layer can hide the CRT even though xterm is healthy.
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.xterm-scrollable-element')).backgroundColor==='rgba(0, 0, 0, 0)');
  await page.waitForTimeout(300);
  assert.ok(await app.evaluate(async({BrowserWindow})=>{
    const screen=await BrowserWindow.getAllWindows()[0].webContents.capturePage();
    const {width,height}=screen.getSize();
    const pixels=screen.crop({x:Math.floor(width*.38),y:Math.floor(height*.23),
      width:Math.floor(width*.24),height:Math.floor(height*.25)}).toBitmap();
    return pixels.some((channel,i)=>i%4===1&&channel>180&&pixels[i+1]<210);
  }),'Expected green shell output on glass');
  if(process.argv.includes('--picture'))await (await import('./picture.mjs')).pictureChecks(page);
  if(process.argv.includes('--variations')){
    const {themeChecks,scrollChecks}=await import('./themes.mjs');
    await themeChecks(page);
    await scrollChecks(page);
    await (await import('./variations.mjs')).variations(page);
  }
  if(process.argv.includes('--benchmark')){
    const {benchmark,cpuLoad}=await import('./benchmark.mjs');
    await cpuLoad(page,app);
    for(const result of await benchmark(page)){
      assert.equal(result.locations,0,result.stop+' uncached uniforms');
      assert.ok(result.draws>0&&result.draws<=(result.stop==='clean'?10:12),result.stop+' draw budget');
    }
    await page.keyboard.press('Enter');
    await prompt();
  }
  // Inspect the audio graph in this isolated test page. The app is muted
  // at the device so automated typing never plays through the speakers.
  await page.evaluate(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    window.contacts=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      window.contacts.push(this.buffer);
      return start.apply(this,args);
    };
  });
  const count=()=>page.evaluate(()=>window.contacts.length);
  const fonts=new Set(),requireMonaco=!!createRequire(import.meta.url)('../monaco.cjs');
  for(const name of ['adm-3a','dec-vt100','mac-128k','ibm-5153','aster-73','commodore-1702','terminal-74']){
    await page.selectOption('#monitor',name);
    await page.waitForFunction(name=>document.body.dataset.front===name,name);
    const font=await page.evaluate(async()=>{
      const {term}=await import('./terminal.mjs');
      const family=term.options.fontFamily.split(',')[0];
      return [...document.fonts].find(f=>f.family===family&&f.status==='loaded')?.family;
    });
    if(name!=='mac-128k'||requireMonaco)assert.ok(font?.startsWith('Afterlight'),name+' bitmap face');
    fonts.add(font);
    const modifier=name==='mac-128k'?'Command':'Ctrl';
    assert.ok(await page.locator('[data-key="'+modifier+'"]').isVisible());
    await page.waitForFunction(()=>{
      const board=document.querySelector('#keyboard');
      const gl=board.querySelector('canvas')?.getContext('webgl2');
      return board.classList.contains('modeled')&&gl?.getParameter(gl.CURRENT_PROGRAM);
    });
    assert.ok(await page.locator('#keyboard button').evaluateAll(buttons=>buttons.every(button=>{
      const {x,y,width,height}=button.getBoundingClientRect();
      return document.elementFromPoint(x+width/2,y+height/2)===button;
    })),name+' projected hit targets');
    await page.waitForSelector('.key-audio:not([aria-busy]) #key-sound:enabled');
    const before=await count();
    await page.keyboard.down('k');
    await page.keyboard.down('k');
    assert.equal(await count(),before+1,name+' auto-repeat should stay quiet');
    await page.keyboard.up('k');
    assert.equal(await count(),before+2,name+' physical release');
    await key('Space');
    assert.equal(await count(),before+4,name+' pointer down/up');
    if(name==='adm-3a'){
      const resize=(w,h)=>app.evaluate(({BrowserWindow},[w,h])=>BrowserWindow.getAllWindows()[0].setContentSize(w,h),[w,h]);
      const old=await page.evaluate(()=>[innerWidth,innerHeight]);
      await resize(880,770);
      await page.waitForSelector('#keyboard:not(.pad)');
      assert.equal(await page.locator('#keyboard button').count(),59);
      await resize(1300,700);
      await page.waitForSelector('#keyboard.pad');
      assert.equal(await page.locator('#keyboard [data-pad]').count(),14);
      await page.keyboard.down('Numpad1');
      assert.equal(await page.locator('[data-key="1"].pressed[data-pad]').count(),1);
      await page.keyboard.up('Numpad1');
      await page.keyboard.press('Backspace');
      await page.click('[data-key="7"][data-pad]');await shown('7');
      await page.keyboard.press('Backspace');
      await resize(...old);
      await page.keyboard.down('ArrowLeft');
      assert.ok(await page.locator('[data-key="H"].pressed').count());
      await page.keyboard.up('ArrowLeft');
      await page.keyboard.press('ArrowRight');
    }
    if(name==='commodore-1702'){
      await page.evaluate(()=>{
        const area=document.querySelector('.xterm-helper-textarea');
        area.addEventListener('keydown',e=>{
          window.paired=[e.key,e.shiftKey];
          e.preventDefault();e.stopImmediatePropagation();
        },{once:true,capture:true});
      });
      await key('Shift');await key('F1');
      assert.deepEqual(await page.evaluate(()=>window.paired),['F2',false]);
    }
    if(name==='dec-vt100'){
      await page.keyboard.down('Numpad1');
      assert.equal(await page.locator('[data-key="1"]').last().evaluate(b=>b.classList.contains('pressed')),true);
      await page.keyboard.up('Numpad1');
      await page.keyboard.press('Backspace');
    }
    if(name==='mac-128k'){
      await key('Shift');await key('[');
      await shown('{');
      await page.keyboard.press('Backspace');
      await key('\\\\');await shown('\\');await page.keyboard.press('Backspace');
    }
  }
  assert.equal(fonts.size,7);
  const audible=await count();
  assert.ok(audible>=28);
  await page.click('#key-sound');
  await page.keyboard.press('k');
  assert.equal(await count(),audible,'muted');
  await page.click('#key-sound');
  await page.keyboard.press('k');
  assert.equal(await count(),audible+2,'unmuted and focused');
  assert.ok(await page.evaluate(()=>window.contacts.every(b=>b.length===4608&&b.sampleRate===32000)));
  for(const view of ['tube','focus','flat']){
    const before=await count();
    await page.click('#'+view);
    assert.ok(await page.isHidden('#keyboard'));
    assert.ok(await page.isVisible('#key-sound'));
    await page.keyboard.press('k');
    assert.equal(await count(),before+2,view+' plays both contacts');
    await page.click('#key-sound');
    await page.keyboard.press('k');
    assert.equal(await count(),before+2,view+' honours mute');
    await page.click('#key-sound');
  }
  await page.keyboard.press('Meta+0');
  assert.ok(await page.isHidden('#key-sound'));
  const directCount=await count();
  await page.keyboard.press('k');
  assert.equal(await count(),directCount,'direct text stays silent');
  await page.click('#back-crt');
  await page.click('#desk');
  await page.keyboard.press('Control+u');
  await shell();
  await shown('test>');
  // Read the actual mesh offsets, including two separate Shift keys. The
  // synthetic shell in this test never has an agent or a real prompt open.
  const strokes=names=>page.waitForFunction(names=>{
    const gl=document.querySelector('#keyboard canvas').getContext('webgl2');
    const p=gl.getParameter(gl.CURRENT_PROGRAM);
    const moved=[...document.querySelectorAll('#keyboard button')].flatMap((b,i)=>{
      const n=gl.getUniform(p,gl.getUniformLocation(p,'stroke['+(i+1)+']'));
      return n?[n===1?b.dataset.key:'moving']:[];
    });
    return moved.join()===names.join();
  },names);
  assert.equal(await page.locator('body').getAttribute('data-view'),'desk');
  await page.keyboard.down('ShiftRight');await page.keyboard.down('a');await page.keyboard.down('s');
  await strokes(['A','S','Shift']);
  assert.ok(await page.locator('[data-key="Shift"]').last().evaluate(b=>b.classList.contains('pressed')));
  await page.keyboard.up('a');await page.keyboard.up('s');await page.keyboard.up('ShiftRight');
  await strokes([]);
  await page.locator('[data-key="F"]').hover();
  await page.mouse.down();await strokes(['F']);await page.mouse.up();await strokes([]);
  await page.keyboard.press('Control+u');
  await prompt();
  assert.equal(await page.evaluate(()=>desktop.start('shell',80,24)),false);
  await page.click('#display-toggle');
  await page.selectOption('#grid','96');
  await page.click('#ex-apply');
  await command('printf "TTY-%s " ready; stty size');
  await shown('TTY-ready 30 96');
  await page.click('#display-toggle');
  await page.selectOption('#grid','auto');
  await page.click('#ex-apply');
  await page.click('#clean');
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setContentSize(1030,720));
  await page.waitForFunction(()=>innerWidth===1030);
  const size=await page.locator('#size').textContent();
  await command('stty size');
  await shown(size.split(' × ').reverse().join(' '));
  await page.click('#desk');
  await command('sleep 20');
  await page.waitForTimeout(100);
  await key('Ctrl');await key('C');
  await command('printf "key-%s\\n" toimii');
  await shown('key-toimii');
  await prompt();
  await key('E');await key('C');await key('H');await key('O');await key('Space');
  await key('Shift');await key('Ä');await key('Ö');
  const beforeReturn=await count();
  await key('Return');
  assert.equal(await count(),beforeReturn+2,'no second hit for the forwarded terminal event');
  await shown('\nÄö');
  await page.click('#focus');
  await command('printf "\\033[?1049h\\033[Halt-%s\\n" screen; read answer; printf "\\033[?1049l"');
  await shown('alt-screen');
  await page.keyboard.press('Enter');
  await page.waitForFunction(async()=>(await import('./terminal.mjs')).term.buffer.active.type==='normal');
  await command('sleep 20');
  await page.waitForTimeout(100);
  await page.keyboard.press('Control+c');
  await command('printf "UNICODE-%s\\n" ääkköset🚀');
  await shown('UNICODE-ääkköset🚀');
  await prompt();
  await page.evaluate(()=>{
    const clipboardData=new DataTransfer();
    clipboardData.setData('text/plain','printf "paste-%s\\n" first\nprintf "paste-%s\\n" second');
    document.querySelector('textarea').dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));
  });
  await page.keyboard.press('Enter');
  await shown('paste-first');
  await shown('paste-second');
  await command('printf "\\033[2J\\033[H\\033[38;2;42;210;127mSELECTME\\033[0m\\n"');
  await prompt();
  await page.waitForFunction(async()=>{
    const b=(await import('./terminal.mjs')).term.buffer.active;
    return b.getLine(b.viewportY).translateToString(true)==='SELECTME';
  });
  const rect=await page.locator('.xterm-screen').boundingBox();
  const [cols,rows]=await page.evaluate(async()=>{const {term}=await import('./terminal.mjs');return [term.cols,term.rows];});
  assert.ok(rect.width>500);
  for(const id of ['mac-128k','terminal-74']){
    await page.selectOption('#monitor',id);
    await page.waitForFunction(id=>document.body.dataset.front===id,id);
    await page.evaluate(async()=>(await import('./terminal.mjs')).term.clearSelection());
    // The text starts at the top left, where spherical displacement is largest.
    const [a,b]=await page.evaluate(async({cols,rows,id})=>{
      const {project}=await import('../../lib/crt/cabinets/model.mjs');
      const {tube:t,camera:c}=await (await fetch('../../lib/crt/cabinets/assets/'+id+'/manifest.json')).json();
      const rect=document.querySelector('.picture').getBoundingClientRect();
      return [.12,8.05].map(col=>{
        const [width,height]=t.rasterSize??t.size,span=t.rasterSize?480/512:.906;
        const x=(col/cols-.5)*span*width,y=(.5-.5/rows)*(t.rasterSize?312/342:span)*height;
        const z=t.center[2]-t.radius+Math.sqrt(t.radius**2-x*x-y*y);
        const [u,v]=project([x+t.center[0],y+t.center[1],z],c);
        return [rect.left+u*rect.width,rect.top+v*rect.height];
      });
    },{cols,rows,id});
    await page.mouse.move(...a);await page.mouse.down();await page.mouse.move(...b,{steps:5});await page.mouse.up();
    assert.equal(await page.evaluate(async()=>(await import('./terminal.mjs')).term.getSelection()),'SELECTME',id);
  }
  assert.equal(await page.evaluate(()=>{
    const clipboardData=new DataTransfer();
    document.querySelector('textarea').dispatchEvent(new ClipboardEvent('copy',{clipboardData,bubbles:true,cancelable:true}));
    return clipboardData.getData('text/plain');
  }),'SELECTME');
  await command('seq 1 8000; printf "DONE-%s\\n" long');
  await shown('DONE-long');
  await command('exit 7');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.endsWith('exit 7'));
  assert.equal(await page.locator('#end').textContent(),'Restart shell');
  await page.click('#end');
  await shell();
  await shown('test>');
  await prompt();
  // Choosing a folder must leave the existing shell (including its state) alone.
  await command('export STILL_HERE=alive');
  await prompt();
  const sub=join(dir,'a folder $with spaces');
  mkdirSync(sub);
  await app.evaluate(({dialog},sub)=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[sub]});
  },sub);
  const added=app.waitForEvent('window');
  await page.click('#session-toggle');
  await page.click('#open');
  const other=await added;
  await other.waitForFunction(()=>document.querySelector('#status')?.textContent==='Shell');
  if(process.argv.includes('--picture')){
    await other.mouse.move(240,3);
    await other.click('#pin');
    await other.click('#explore');
    await other.locator('.tile').filter({hasText:'Night shift'}).click();
    await other.click('#ex-update');
    await other.fill('#ex-name','Shared');
    await other.click('#ex-confirm');
    await page.waitForFunction(()=>localStorage.getItem('afterlight.themes.v1').includes('Shared'));
    assert.equal(await page.evaluate(async()=>(await import('./terminal.mjs')).crt.tune.snapshot().choice.stop),'clean');
    await other.keyboard.press('Escape');
  }
  assert.equal(await other.locator('#folder').textContent(),sub);
  await other.keyboard.insertText('printf "FOLDER-%s\\n" "$PWD"');
  await other.keyboard.press('Enter');
  await other.waitForFunction(async sub=>{
    const {term}=await import('./terminal.mjs');
    const b=term.buffer.active;
    return Array.from({length:term.rows},(_,i)=>b.getLine(i)?.translateToString(true)).join('').includes('FOLDER-'+sub);
  },sub);
  await other.keyboard.insertText('exit');
  await other.keyboard.press('Enter');
  await other.waitForFunction(()=>document.querySelector('#status').textContent.endsWith('exit 0'));
  await other.close();
  await page.locator('textarea').focus();
  await command('printf "ORIGINAL-%s\\n" "$STILL_HERE"');
  await shown('ORIGINAL-alive');
  assert.equal(await page.locator('#notice').isVisible(),false);
  await page.evaluate(()=>document.querySelector('#screen').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForFunction(()=>document.body.dataset.view==='clean');
  assert.ok(await page.isHidden('#back-crt'));
  assert.ok(await page.isDisabled('#clean'));
  await command('printf "survived-%s\\n" loss');
  await shown('survived-loss');
  await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1});});
  await page.click('#session-toggle');
  await page.click('#end');
  await page.waitForFunction(()=>document.querySelector('#end').textContent.includes('Restart'));
  assert.deepEqual(errors,[]);
  console.log('Desktop checks passed');
}finally{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().forEach(w=>w.destroy())).catch(()=>{});
  await app.close().catch(()=>{});
  rmSync(dir,{recursive:true,force:true});
}
