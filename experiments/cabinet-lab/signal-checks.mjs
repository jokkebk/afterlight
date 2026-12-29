// Browser integration harness: exercises actual controls, file inputs and exports.
const iframe=document.querySelector('iframe'),report=document.querySelector('#report');
const pause=()=>new Promise(r=>setTimeout(r,120));
document.querySelector('#run').onclick=async()=>{
 const results=[],check=(name,pass)=>{results.push({name,pass:!!pass});if(!pass)throw Error(name);};
 const d=iframe.contentDocument,w=iframe.contentWindow;let restore=()=>{};
 try{
  const wait=async f=>{for(let i=0;i<100;i++){if(f())return;await pause();}throw Error('Timed out');};
  await wait(()=>d.querySelector('#status').textContent.includes('output'));
  const click=s=>d.querySelector(s).click(),change=(id,value)=>{const e=d.getElementById(id);e.value=value;e.dispatchEvent(new w.Event(e.type==='range'?'input':'change',{bubbles:true}));};
  const picture=()=>d.querySelector('#screen').toDataURL(),status=()=>d.querySelector('#profile-status').textContent;
  const file=(id,blob,name)=>{const dt=new w.DataTransfer();dt.items.add(new w.File([blob],name,{type:blob.type}));const e=d.getElementById(id);e.files=dt.files;e.dispatchEvent(new w.Event('change',{bubbles:true}));};
  const load=async p=>{d.querySelector('#profile-status').textContent='';file('profile-file',new Blob([JSON.stringify(p)],{type:'application/json'}),'look.json');await wait(()=>status()!=='');};
  let saved;const create=w.URL.createObjectURL,anchor=w.HTMLAnchorElement.prototype.click;
  w.URL.createObjectURL=function(blob){if(blob.type==='application/json')saved=blob;return create.call(this,blob);};
  w.HTMLAnchorElement.prototype.click=function(){if(!this.download)anchor.call(this);};
  restore=()=>{w.URL.createObjectURL=create;w.HTMLAnchorElement.prototype.click=anchor;};
  const save=async()=>{saved=null;click('#settings');check('Profile download is JSON',saved?.type==='application/json');return JSON.parse(await saved.text());};
  click('#c64-pal');await wait(()=>status().startsWith('Loaded'));
  check('Built-in look selects C64, PAL and 1702',d.querySelector('#mode').value==='c64'&&d.querySelector('#signal-path').value==='pal'&&d.body.dataset.front==='commodore-1702');
  const pal=picture();click('#signal-compare');check('RGB comparison changes the rendered image',picture()!==pal&&d.querySelector('#caption').textContent.includes('RGB COMPARISON'));click('#signal-compare');check('Restoring signal is deterministic',picture()===pal);
  change('mode','rgb');change('scene','signal');change('delay',0);change('crosstalk',1);const patterns=picture();change('signal-path','yc');check('Separated Y/C differs from composite on signal patterns',picture()!==patterns);change('signal-path','rgb');check('RGB disables signal controls',d.querySelector('#signal-controls').disabled);change('signal-path','pal');
  change('bandwidth',.7);change('carrier-phase',.25);change('saturation',1.2);change('exposure',1.1);const before=picture(),p=await save();
  check('Export records source, signal and format version',p.version===1&&p.input.scene==='signal'&&p.signal.phase===.25&&p.signal.bandwidth===.7);
  change('scene','black');change('mode','mono');change('signal-path','rgb');await load(p);check('Reload restores every control and exact rendered frame',status().startsWith('Loaded')&&picture()===before&&d.querySelector('#mode').value==='rgb');
  for(const [label,invalid] of [['future version',{...p,version:2}],['invalid signal',{...p,signal:{...p.signal,bandwidth:9}}],['external cabinet',{...p,cabinet:'https://example.com/model'}]]){await load(invalid);check(label+' is rejected without changing the frame',!status().startsWith('Loaded')&&picture()===before);}
  await load({...p,input:{kind:'local-image',sha256:'0'.repeat(64)}});check('Missing local image leaves the current look intact',status().includes('matching local image')&&picture()===before);
  const c=d.createElement('canvas');c.width=c.height=16;c.getContext('2d').fillRect(0,0,16,16);const blob=await new Promise(r=>c.toBlob(r));file('file',blob,'fixture.png');await wait(()=>picture()!==before);const imageProfile=await save();check('Image profiles contain a fingerprint, not image bytes',imageProfile.input.kind==='local-image'&&imageProfile.input.sha256.length===64&&!JSON.stringify(imageProfile).includes('data:'));
  await load(imageProfile);check('Matching local image profile reloads',status().startsWith('Loaded'));
  await load({...p,cabinet:'studio',settings:{...p.settings,room:.5,bounce:.7},optics:{shape:'cylinder',curvature:.8,scatter:.6,frame:false}});check('Procedural geometry survives profile application',d.body.dataset.front==='studio'&&d.querySelector('#shape').value==='cylinder'&&!d.querySelector('#frame').checked&&d.querySelector('#curvature').value==='0.8');
  check('No renderer alert',d.querySelector('#error').hidden);
  report.textContent=JSON.stringify({pass:true,created:new Date().toISOString(),browser:navigator.userAgent,results},null,2);
 }catch(e){report.textContent=JSON.stringify({pass:false,error:e.stack,results},null,2);}finally{restore();}
};
