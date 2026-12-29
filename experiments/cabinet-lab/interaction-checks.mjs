const iframe=document.querySelector('iframe'),report=document.querySelector('#report');
const pause=()=>new Promise(r=>setTimeout(r,120));
document.querySelector('#run').onclick=async()=>{const results=[];const check=(name,pass)=>{results.push({name,pass:!!pass});if(!pass)throw Error(name);};try{const d=iframe.contentDocument,w=iframe.contentWindow,wait=async f=>{for(let i=0;i<80;i++){if(f())return;await pause();}throw Error('Timed out');};await wait(()=>d.querySelector('#status').textContent.includes('output'));const click=s=>d.querySelector(s).click();const change=(id,value)=>{const e=d.getElementById(id);e.value=value;e.dispatchEvent(new w.Event(e.type==='range'?'input':'change',{bubbles:true}));};
 check('Drawer begins closed and inert',d.querySelector('#tweaks').inert);click('#reveal');check('Click opens the drawer',!d.querySelector('#tweaks').inert);click('#pin');click('[data-model="ibm-5153"]');await wait(()=>d.querySelector('#title').textContent.includes('IBM'));change('binding','mode');const knob=d.querySelector('[data-control="upper-dial"]');knob.value=.6;knob.dispatchEvent(new w.Event('input'));check('Cabinet knob changes palette',d.querySelector('#mode').value==='ega');
 for(const model of ['studio','bare','commodore-1702']){click('[data-model="'+model+'"]');await wait(()=>d.body.dataset.front===model&&!d.querySelector('#status').textContent.startsWith('Loading'));check(model+' renders without an alert',d.querySelector('#error').hidden);}
 change('mode','rgb');for(const scene of ['chart','grid','light','orbit','arcade','scroll','beam','black','signal','landscape']){change('scene',scene);await pause();check(scene+' renders',d.querySelector('#error').hidden);}
 click('[data-model="studio"]');change('shape','cylinder');change('curvature','1');change('room','1');change('bounce','1');check('Adjustable geometry and lighting limits render',d.querySelector('#error').hidden);click('#compare');check('Source comparison is visible',!d.querySelector('#source-view').hidden);click('#compare');
 const picture=()=>d.querySelector('#screen').toDataURL();
 for(const model of ['adm-3a','dec-vt100','mac-128k','aster-73','terminal-74','ibm-5153','commodore-1702']){
  click('[data-machine="'+model+'"]');await wait(()=>d.body.dataset.front===model&&!d.querySelector('#status').textContent.startsWith('Loading'));
  check(model+' has a matching keyboard',d.querySelectorAll('#keyboard button').length>=58&&!d.querySelector('#keyboard').hidden);
  check(model+' has a live key mesh',d.querySelector('#keyboard.modeled canvas')?.width>0);
  if(model==='aster-73'){
   const knob=d.querySelector('[data-control="texture"]');knob.value='.34';knob.dispatchEvent(new w.Event('input'));
   check('Aster dial changes tube texture',d.querySelector('#texture').value==='0.34');
  }
  if(model==='ibm-5153')check('PC board includes function keys',d.querySelector('[data-key="F10"]'));
 }
 const key=name=>click('[data-key="'+name+'"]');
 key('Shift');key('Ä');key('Return');key('A');key('←');key('Ö');
 check('Nordic keys, shift, return and insertion',d.querySelector('#entry').value==='Ä\nöa');
 key('⌫');check('Backspace edits locally',d.querySelector('#entry').value==='Ä\na');
 click('#keys');check('Keyboard hides without losing text',d.querySelector('#keyboard').hidden&&d.querySelector('#entry').value==='Ä\na');
 click('#keys');key('Clear');check('Clear empties the text',d.querySelector('#entry').value==='');
 change('scene','beam');change('display','clean');
 for(const id of ['bloom','convergence','falloff','wear']){
  change(id,0);const clean=picture();change(id,.6);check(id+' changes the frame',picture()!==clean);
 }
 const rich=picture();click('#neutral');check('Effect bypass is visible',picture()!==rich);click('#neutral');
 check('Restoring effects reproduces the exact frame',picture()===rich);
 change('display','green');const mono=picture();change('convergence',0);
 check('A monochrome beam has no colour separation',picture()===mono);
 click('#standby');const dark=picture();change('bloom',0);
 check('Power off removes glow',picture()===dark);click('#standby');
 click('#close-panel');check('Close restores focus to accessible trigger',d.querySelector('#tweaks').inert&&d.activeElement.id==='reveal');click('#reveal');d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));check('Escape closes the drawer',d.querySelector('#tweaks').inert);
 click('#reveal');d.dispatchEvent(new w.PointerEvent('pointerdown',{bubbles:true}));d.dispatchEvent(new w.PointerEvent('pointerup',{bubbles:true}));d.querySelector('#tweaks').dispatchEvent(new w.PointerEvent('pointerleave'));for(let n=0;n<6;n++)await pause();check('Pointer exit hides unpinned controls',d.querySelector('#tweaks').inert);d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Tab',bubbles:true}));click('#reveal');d.querySelector('#tweaks').dispatchEvent(new w.PointerEvent('pointerleave'));for(let n=0;n<6;n++)await pause();check('Keyboard focus keeps controls open',!d.querySelector('#tweaks').inert);click('#close-panel');
 iframe.style.width='500px';await pause();check('Narrow studio has no horizontal overflow',d.documentElement.scrollWidth<=d.documentElement.clientWidth);click('#reveal');check('Narrow screen can open controls',!d.querySelector('#tweaks').inert);check('Choices replace all studio dropdowns',[...d.querySelectorAll('select')].every(s=>s.hidden));
 report.textContent=JSON.stringify({pass:true,created:new Date().toISOString(),results},null,2);
 }catch(e){report.textContent=JSON.stringify({pass:false,error:e.message,results},null,2);}};
