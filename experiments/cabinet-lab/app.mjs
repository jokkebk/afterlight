import {prepareFonts} from '../../lib/crt/cabinets/fonts/index.mjs';
import {SignalGPU} from '../signal-lab/gpu.mjs';
import {keyboard,lightKeys,paintText} from '../../lib/crt/cabinets/keyboard.mjs';
import {validateProfile,ranges} from './profile.mjs';
import {CabinetRenderer} from '../../lib/crt/cabinets/gpu.mjs';
import {choices,drawer} from '../ui/controls.mjs';
import {makeSource} from '../motion-lab/source.mjs';
import {project} from '../../lib/crt/cabinets/model.mjs';
import {artwork,sample,paintLight} from '../color-lab/source.mjs';
import {transform,SOURCES,DISPLAYS} from '../color-lab/model.mjs';
const $=s=>document.querySelector(s),modes=['rgb','amiga','c64','ega','rgbi','mono'];
let front='commodore-1702',scene='landscape',showSource=false,processed,signalBypass=false,processingMs=0,paletteMs=0,profileVersion=0;
const moving=new Set(['light','orbit','arcade','scroll']);
let signalGPU,renderer,manifest,converted,original=artwork(),identity={kind:'authored',scene:'landscape'},power=true,lightingOnly=false,playing=false,time=0,raf=0,last=null,lastDraw=0,fence=null,cabinetVersion=0,inputVersion=0;
const entry=$('#entry'),board=$('#keyboard');
let bypass=false,keysVisible=true;
const effectKeys=['texture','grain','band','weave'];
for(const [id,[label,max,step,value]] of Object.entries(ranges)){
 const el=document.createElement('label');
 el.innerHTML=`${label}<output id="${id}-value"></output><input id="${id}" type="range" min="0" max="${max}" step="${step}" value="${value}">`;
 $('#finish').append(el);
 el.querySelector('input').oninput=()=>render(id==='convergence'||effectKeys.includes(id));
}
const extra=()=>Object.fromEntries(Object.keys(ranges).map(id=>[id,+$('#'+id).value]));
const settings=()=>({...extra(),mode:$('#mode').value,display:$('#display').value,spread:+$('#spread').value,dither:+$('#dither').value,drive:+$('#drive').value,exposure:+$('#exposure').value,transfer:$('#transfer').value,gamma:+$('#gamma').value,phase:0,room:+$('#room').value,bounce:+$('#bounce').value,glass:+$('#glass').value,power,lightingOnly});
const optics=()=>({shape:$('#shape').value,curvature:+$('#curvature').value,scatter:+$('#scatter').value,glass:+$('#glass').value,bounce:+$('#bounce').value,room:+$('#room').value,frame:$('#frame').checked});
const signalSettings=()=>({path:$('#signal-path').value,bandwidth:+$('#bandwidth').value,crosstalk:+$('#crosstalk').value,delay:+$('#delay').value,phase:+$('#carrier-phase').value,saturation:+$('#saturation').value});
function updateSignal(frameOnly=false){const start=performance.now();processed=signalGPU.render(signalSettings());processingMs=performance.now()-start;if(frameOnly===true){render(true,true);return;}$('#signal-controls').disabled=$('#signal-path').value==='rgb';for(const id of ['bandwidth','crosstalk','delay','carrier-phase','saturation'])$('#'+id+'-value').value=id==='bandwidth'?(+$('#'+id).value).toFixed(1)+' MHz':Math.round(+$('#'+id).value*100)+'%';render();}
function signalPattern(){const c=artwork('black');c.width=320;c.height=200;const ctx=c.getContext('2d'),b=new Uint8ClampedArray(320*200*4);for(let y=0;y<200;y++)for(let x=0;x<320;x++){let rgb;if(y<50){const v=x%2?235:20;rgb=[v,v,v];}else if(y<100)rgb=x<160?[180,60,60]:[60,98,180];else if(y<150)rgb=y%2?[190,60,70]:[40,120,190];else{const v=(x+y)%8<4?220:35;rgb=[v,v,v];}b.set([...rgb,255],(y*320+x)*4);}ctx.putImageData(new ImageData(b,320,200),0,0);return c;}
function syncChoices(){document.querySelectorAll('select[data-choices]').forEach(s=>s.dispatchEvent(new Event('sync')));}

function stop(){playing=false;cancelAnimationFrame(raf);last=null;$('#play').textContent='Play scene';$('#play').setAttribute('aria-pressed','false');}
function fail(e){stop();$('#error').hidden=false;$('#error').textContent=e.message||String(e);}
function graphicsFailure(e){
 board.replaceChildren();desk();entry.hidden=true;
 for(const el of document.querySelectorAll('.strip button,#machines button'))el.disabled=true;
 stop();const c=$('#source-view');c.width=320;c.height=200;c.getContext('2d').putImageData(new ImageData(converted?.bytes??sample(original,320,200),320,200),0,0);c.hidden=false;$('#screen').hidden=true;$('#controls').hidden=true;
 for(const el of $('#tweaks').querySelectorAll('button,input,select'))if(!['pin','close-panel'].includes(el.id))el.disabled=true;
 $('#caption').textContent='SOURCE PREVIEW / CRT UNAVAILABLE';$('#error').hidden=false;$('#error').textContent='CRT rendering is unavailable. Reload to try again. '+(e.message||e);
}
function desk(){
 const shown=keysVisible&&board.childElementCount>0;
 board.hidden=!shown;
 document.body.classList.toggle('desk',shown);
 $('#keys').disabled=!board.childElementCount;
 $('#keys').setAttribute('aria-pressed',shown);
}
function pick(name){
 $('#scene').value=name;
 $('#scene').dispatchEvent(new Event('change'));
}
function write(focus=true){
 if(!power)togglePower();
 if(lightingOnly)$('#lighting').click();
 if(showSource)$('#compare').click();
 if(scene!=='type'||identity.kind!=='authored')pick('type');
 else convert();
 if(focus&&!showSource&&!entry.hidden)entry.focus({preventScroll:true});
}
const buildKeys=keyboard({board,entry,write,scene:n=>pick($('#scene').options[n].value)});
$('#type').onclick=()=>write();
$('#keys').onclick=()=>{keysVisible=!keysVisible;desk();render(false);};
$('#standby').onclick=togglePower;
$('#neutral').onclick=()=>{
 bypass=!bypass;
 $('#neutral').setAttribute('aria-pressed',bypass);
 $('#neutral').textContent=bypass?'Restore tube & finish':'Bypass tube & finish';
 render();
};
for(const [id,delta] of [['previous',-1],['next',1]])$('#'+id).onclick=()=>{
 const el=$('#scene');pick(el.options[(el.selectedIndex+delta+el.length)%el.length].value);
};
for(const button of document.querySelectorAll('[data-model]')){
 if(['studio','bare'].includes(button.dataset.model))continue;
 const tab=button.cloneNode(true);
 tab.removeAttribute('data-model');
 tab.dataset.machine=button.dataset.model;
 tab.onclick=()=>{button.click();if(!entry.hidden)entry.focus({preventScroll:true});};
 $('#machines').append(tab);
}
function binding(c){return c.id==='upper-dial'?$('#binding').value:c.defaultBinding;}
function readBinding(name){return name==='mode'||name==='sourceMode'?modes.indexOf($('#mode').value)/(modes.length-1):+$('#'+name).value/+$('#'+name).max;}
function setBinding(name,value){if(name==='mode'||name==='sourceMode'){$('#mode').value=modes[Math.round(value*(modes.length-1))];convert();}else{$('#'+name).value=value*+$('#'+name).max;render(name==='drive'||effectKeys.includes(name));}}
function controls(){const node=$('#controls');node.replaceChildren();manifest.controls.forEach(c=>{const pos=project(c.center,manifest.camera),size=c.type==='dial'?c.radius*2:c.size[0],el=document.createElement(c.type==='dial'?'label':'button');el.className='hotspot';el.style.left=pos[0]*100+'%';el.style.top=pos[1]*100+'%';el.style.width=size/manifest.camera.viewWidth*100+'%';el.style.height=size/manifest.camera.viewHeight*100+'%';if(c.type==='dial'){const input=document.createElement('input');input.type='range';input.min=0;input.max=1;input.step=['mode','sourceMode'].includes(binding(c))?1/(modes.length-1):+$('#'+binding(c)).step/+$('#'+binding(c)).max;input.dataset.control=c.id;input.setAttribute('aria-label',c.id.replaceAll('-',' ')+' — '+(({room:'Room brightness',bounce:'Screen light on housing',mode:'Source colors',sourceMode:'Source colors',drive:'Screen drive'})[binding(c)]??ranges[binding(c)]?.[0]));input.value=readBinding(binding(c));input.oninput=()=>setBinding(binding(c),+input.value);el.title=binding(c)+' · drag or use arrow keys';el.append(input);}else{el.setAttribute('aria-label','Cabinet power switch');el.setAttribute('aria-pressed',power);el.onclick=togglePower;el.title='Power';}node.append(el);});}
function render(reconstruct=true,frameOnly=false){if(!renderer||!manifest||!converted)return;try{const start=performance.now(),p=settings();
 if(bypass)for(const id of Object.keys(ranges))p[id]=0;
 if(effectKeys.some(k=>p[k]))p.effects=Object.fromEntries(effectKeys.map(k=>[k,p[k]]));
 p.indicators=!bypass;p.time=time;p.transparent=true;
 const source=signalBypass?signalGPU.source:processed;
 if(front==='studio'||front==='bare'){
  if(reconstruct)renderer.color.renderEncoded(source,p);
  renderer.color.draw(p.exposure,front==='studio'?optics():null);
 }else{
  if(reconstruct)renderer.renderEncoded(source,p);
  p.knobValues=manifest.controls.filter(c=>c.type==='dial').map(c=>readBinding(binding(c)));
  renderer.draw(p);
 }
 lightKeys(board,converted.bytes,p,DISPLAYS[p.display].tint);
 if(frameOnly)return;
 for(const [key,[,max]] of Object.entries(ranges)){
  const el=$('#'+key);
  el.disabled=bypass||((front==='studio'||front==='bare')&&key!=='convergence')||
    (key==='convergence'&&['green','amber'].includes(p.display));
  $('#'+key+'-value').value=key==='convergence'?Number(el.value).toFixed(2)+' px':Math.round(+el.value/max*100)+'%';
 }
 $('#standby').disabled=$('#power').disabled;
 $('#standby').setAttribute('aria-pressed',power);
 $('#current').textContent=identity.kind==='upload'?'Local image':$('#scene').selectedOptions[0].text;
 $('#type').setAttribute('aria-pressed',!entry.hidden);
 board.classList.toggle('dark',!power);
 document.body.style.setProperty('--ambient',Math.min(1,.15+p.room*p.exposure*1.1));
 board.style.setProperty('--room',.28+Math.min(1,p.room*p.exposure)*.88);
 board.style.setProperty('--age',p.wear);
 for(const id of ['room','bounce','glass','drive','dither','spread','exposure'])$('#'+id+'-value').value=Math.round(p[id]*100)+'%';for(const id of ['curvature','scatter'])$('#'+id+'-value').value=Math.round(+$('#'+id).value*100)+'%';$('#gamma-value').value=(+$('#gamma').value).toFixed(1);$('#gamma').disabled=p.transfer!=='power';syncChoices();$('#state').textContent=power?'POWER ON':'POWER OFF';$('#power').setAttribute('aria-pressed',power);$('#power').textContent=power?'Power on':'Power off';$('#caption').textContent=SOURCES[p.mode].label.toUpperCase()+' / '+(signalBypass?'RGB COMPARISON':{'rgb':'RGB','yc':'Y/C','pal':'PAL COMPOSITE'}[signalSettings().path]);$('#status').textContent=`${manifest.title} · ${manifest.bake.output.join(' × ')} output · ${paletteMs.toFixed(1)} ms source CPU · ${processingMs.toFixed(1)} ms signal submission (last update) · ${(performance.now()-start).toFixed(1)} ms CRT preparation + submission (not GPU time)`;$('#error').hidden=true;manifest.controls.forEach(c=>{const input=$('[data-control="'+c.id+'"]');if(input)input.value=readBinding(binding(c));});$('#controls button')?.setAttribute('aria-pressed',power);}catch(e){fail(e);}}
function preview(){
 const c=$('#source-view');
 c.width=converted.width;c.height=converted.height;
 c.getContext('2d').putImageData(new ImageData(converted.bytes,c.width,c.height),0,0);
}
function convert(frameOnly=false){
 entry.hidden=identity.kind!=='authored'||scene!=='type';
 if(!entry.hidden)paintText(original,front,entry);
 try{const start=performance.now(),p=settings(),w=p.mode==='c64'?160:320;converted=transform(sample(original,w,200),w,200,p.mode,p.dither);paletteMs=performance.now()-start;if(showSource)preview();signalGPU.upload(converted.bytes);updateSignal(frameOnly);}catch(e){fail(e);}}
async function choose(id,refresh=true){stop();const version=++cabinetVersion;$('#status').textContent='Loading '+id+'…';try{const adjustable=['studio','bare'].includes(id);if(adjustable)++renderer.serial;const result=adjustable?{id,title:id==='studio'?'Adjustable tube':'Bare phosphor screen',controls:[],bake:{output:[960,720]}}:await renderer.load(id);if(adjustable){renderer.canvas.width=960;renderer.canvas.height=720;}if(!result||version!==cabinetVersion)return false;front=id;document.body.dataset.front=id;manifest=result;
 buildKeys(id,result.camera);desk();
 document.querySelectorAll('[data-machine]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.machine===id));
 for(const [key,max] of [['room',adjustable?1:1.5],['bounce',adjustable?1:3]]){$('#'+key).max=max;$('#'+key).value=Math.min(+$('#'+key).value,max);}$('#geometry').disabled=id!=='studio';$('#geometry-note').hidden=id==='studio';$('#power').disabled=adjustable;$('#lighting').disabled=adjustable;if(adjustable){power=true;lightingOnly=false;$('#lighting').setAttribute('aria-pressed',false);$('#lighting').textContent='Isolate screen light';}$('#mesh').hidden=adjustable;$('#manifest').hidden=adjustable;$('.picture').style.aspectRatio=manifest.bake.output.join('/');document.querySelectorAll('[data-model]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.model===id));$('#title').textContent=manifest.title;$('#binding-label').hidden=id!=='ibm-5153';$('#knob-hint').textContent=manifest.controls.length>1?'Drag the dials or focus them and use arrow keys.':manifest.controls.length?'The cabinet power switch works.':'';$('#mesh').href='../../lib/crt/cabinets/assets/'+id+'/front.glb';$('#manifest').href='../../lib/crt/cabinets/assets/'+id+'/manifest.json';if(refresh){controls();convert();}return true;}catch(e){if(version===cabinetVersion)fail(e);return false;}}
function togglePower(){power=!power;if(!power)entry.blur();render(false);}
let movingSource;
function lightFrame(frameOnly=false){
 if(scene==='light')paintLight(original,time);
 else {
  const {width,height,data}=movingSource.frame(Math.floor(time*60));
  if(original.width!==width||original.height!==height){original.width=width;original.height=height;}
  const frame=new ImageData(width,height);
  for(let i=0;i<data.length;i+=4){
   frame.data[i+3]=255;
   if(!data[i+3])continue;
   for(let c=0;c<3;c++){
    const v=data[i+c];
    frame.data[i+c]=Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
   }
  }
  original.getContext('2d').putImageData(frame,0,0);
 }
 identity={kind:'authored',scene,seconds:time,sourceTiming:'held progressive frame'};
 $('#time').value=time;
 convert(frameOnly);
}

function tick(now){if(!playing)return;if(document.hidden){last=null;raf=requestAnimationFrame(tick);return;}if(last!==null)time=(time+Math.min((now-last)/1000,.1))%24;last=now;const g=renderer.gpu.gl;if(fence){if(g.clientWaitSync(fence,0,0)===g.TIMEOUT_EXPIRED){raf=requestAnimationFrame(tick);return;}g.deleteSync(fence);fence=null;}if(now-lastDraw>=1000/60-.5){lightFrame(true);if(!playing)return;fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);g.flush();lastDraw=now;}raf=requestAnimationFrame(tick);}
$('#play').onclick=()=>{if(playing){stop();return;}playing=true;last=null;$('#play').textContent='Pause scene';$('#play').setAttribute('aria-pressed','true');raf=requestAnimationFrame(tick);};
$('#time').oninput=()=>{stop();time=+$('#time').value;lightFrame(true);};document.addEventListener('visibilitychange',()=>{last=null;});
document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{++profileVersion;choose(b.dataset.model);});$('#mode').onchange=convert;$('#drive').oninput=()=>render();for(const id of ['room','bounce','glass'])$('#'+id).oninput=()=>render(false);$('#power').onclick=togglePower;$('#binding').onchange=()=>{controls();render(false);};$('#lighting').onclick=()=>{lightingOnly=!lightingOnly;$('#lighting').setAttribute('aria-pressed',lightingOnly);$('#lighting').textContent=lightingOnly?'Restore full picture':'Isolate screen light';render(false);};
function setScene(name,seconds=0){
 stop();++inputVersion;
 scene=$('#scene').value=name;time=seconds;
 original=name==='signal'?signalPattern():artwork(moving.has(name)||['type','beam'].includes(name)?'black':name);
 identity={kind:'authored',scene};
 $('#motion').hidden=!moving.has(name);
 if(moving.has(name)||name==='beam'){
  movingSource=makeSource(name,60,1,'ice');
  lightFrame();
 }else convert();
}
$('#scene').onchange=()=>setScene($('#scene').value);
$('.picture').addEventListener('click',e=>{
 if(e.target===$('#screen')&&!entry.hidden)entry.focus({preventScroll:true});
});
for(const id of ['display','transfer'])$('#'+id).onchange=()=>render();
for(const id of ['spread','gamma'])$('#'+id).oninput=()=>render();
$('#dither').oninput=convert;$('#exposure').oninput=()=>render(false);
for(const id of ['curvature','scatter','frame'])$('#'+id).oninput=()=>render(false);$('#shape').onchange=()=>render(false);
$('#compare').onclick=()=>{showSource=!showSource;$('#source-view').hidden=!showSource;if(showSource)preview();$('#controls').hidden=showSource;$('#compare').setAttribute('aria-pressed',showSource);};

$('#signal-path').onchange=updateSignal;for(const id of ['bandwidth','crosstalk','delay','carrier-phase','saturation'])$('#'+id).oninput=updateSignal;
$('#signal-compare').onclick=()=>{signalBypass=!signalBypass;$('#signal-compare').setAttribute('aria-pressed',signalBypass);$('#signal-compare').textContent=signalBypass?'Restore signal path':'Compare RGB reference';render();};
$('#upload').onclick=()=>$('#file').click();$('#file').onchange=async()=>{const file=$('#file').files[0];$('#file').value='';if(!file)return;stop();const version=++inputVersion;let url;try{if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>24*1024*1024)throw Error('Choose a PNG, JPEG or WebP below 24 MB.');url=URL.createObjectURL(file);const img=new Image();img.src=url;await img.decode();if(img.width*img.height>40_000_000)throw Error('Choose an image below 40 megapixels.');const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());if(version!==inputVersion)return;original=img;identity={kind:'upload',name:file.name,sha256:[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('')};$('#motion').hidden=true;convert();}catch(e){if(version===inputVersion)fail(e);}finally{if(url)URL.revokeObjectURL(url);}};
function exportData(){return {model:'cabinet-0.1',cabinet:manifest.id,bake:manifest.bake,settings:settings(),signal:signalSettings(),signalBypass,optics:front==='studio'?optics():null,bindings:manifest.controls.map(c=>({id:c.id,binding:binding(c)})),input:identity,source:[320,200],output:manifest.bake.output};}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('#download').onclick=()=>{stop();$('#screen').toBlob(b=>b?download(b,'afterlight-'+manifest.id+'.png'):fail(Error('PNG export failed.')),'image/png');};$('#settings').onclick=()=>{stop();download(new Blob([JSON.stringify(profileData(),null,2)],{type:'application/json'}),'afterlight-profile.json');};
$('#capture').hidden=!['localhost','127.0.0.1'].includes(location.hostname);$('#capture').onclick=async()=>{stop();try{const r=await fetch('/api/results',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...exportData(),kind:'capture',image:$('#screen').toDataURL('image/png'),browser:navigator.userAgent,info:renderer.gpu.info})});if(!r.ok)throw Error('Capture failed.');const saved=await r.json();$('#status').textContent='Saved '+saved.image;}catch(e){fail(e);}};
$('#screen').addEventListener('webglcontextlost',e=>{e.preventDefault();graphicsFailure(Error('Graphics context lost.'));});
function profileData(){return validateProfile({kind:'afterlight-profile',version:1,name:'My Afterlight look',cabinet:front,settings:settings(),signal:signalSettings(),optics:{shape:$('#shape').value,curvature:+$('#curvature').value,scatter:+$('#scatter').value,frame:$('#frame').checked},binding:$('#binding').value,input:identity.kind==='upload'?{kind:'local-image',name:identity.name,sha256:identity.sha256}:{kind:'authored',scene,seconds:time}});}
async function applyProfile(raw,version){if(version!==profileVersion)return;const p=validateProfile(raw);if(p.input.kind==='local-image'&&(identity.kind!=='upload'||identity.sha256!==p.input.sha256))throw Error('Open the matching local image before loading this profile.');stop();++inputVersion;const loaded=await choose(p.cabinet,false);if(version!==profileVersion)return;if(!loaded)throw Error('Could not load the profile cabinet.');
 for(const [key,value] of Object.entries(p.settings)){const el=$('#'+key);if(el&&el.type!=='button')el.value=value;}power=p.settings.power;lightingOnly=p.settings.lightingOnly;$('#lighting').setAttribute('aria-pressed',lightingOnly);$('#lighting').textContent=lightingOnly?'Restore full picture':'Isolate screen light';
 for(const [key,value] of Object.entries(p.optics)){const el=$('#'+key);if(key==='frame')el.checked=value;else el.value=value;}
 $('#binding').value=p.binding;for(const [key,value] of Object.entries(p.signal))$('#'+({path:'signal-path',phase:'carrier-phase'}[key]||key)).value=value;signalBypass=false;$('#signal-compare').setAttribute('aria-pressed',false);$('#signal-compare').textContent='Compare RGB reference';
 if(bypass){bypass=false;$('#neutral').setAttribute('aria-pressed',false);$('#neutral').textContent='Bypass tube & finish';}
 if(p.input.kind==='authored')setScene(p.input.scene,p.input.seconds);else convert();
 controls();syncChoices();$('#profile-status').textContent='Loaded '+p.name+(p.input.kind==='current'?' · using the current image':'');}
$('#load-profile').onclick=()=>$('#profile-file').click();$('#profile-file').onchange=async()=>{const file=$('#profile-file').files[0];$('#profile-file').value='';if(!file)return;const version=++profileVersion;try{if(file.size>65536)throw Error('Choose a profile below 64 KB.');await applyProfile(JSON.parse(await file.text()),version);}catch(e){if(version===profileVersion)$('#profile-status').textContent=e.message;}};
$('#c64-pal').onclick=async()=>{const version=++profileVersion;try{const r=await fetch(new URL('looks/c64-pal-1702.json'+new URL(import.meta.url).search,import.meta.url));if(!r.ok)throw Error('Preset unavailable');await applyProfile(await r.json(),version);}catch(e){if(version===profileVersion)$('#profile-status').textContent=e.message;}};
choices();drawer();
try{renderer=new CabinetRenderer($('#screen'),320,200,{transparent:true});signalGPU=new SignalGPU(renderer.gpu);await prepareFonts();await choose('commodore-1702');}catch(e){graphicsFailure(e);}
