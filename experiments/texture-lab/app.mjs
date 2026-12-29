import {CabinetRenderer} from '../../lib/crt/cabinets/gpu.mjs';
import {project} from '../../lib/crt/cabinets/model.mjs';
import {EFFECT_PRESETS} from '../../lib/crt/index.mjs';
import {paint} from './source.mjs';
import {DEFAULT_LOOK,checkLook} from './look.mjs';
const $=s=>document.querySelector(s),clone=x=>structuredClone(x),motion=matchMedia('(prefers-reduced-motion: reduce)');
let look=clone(DEFAULT_LOOK),renderer=null,sourceTexture=null,manifest=null,ready=false,failed=false,power=true,paused=motion.matches,compare=false,last=null,lastDraw=-Infinity,frameHandle=0,fence=null;
let canvas=$('#screen'),source=document.createElement('canvas');
const cards=[['texture','Texture','Fine structure, fixed to the tube.',1],['grain','Grain','A faint shimmer in the signal.',.16],['band','Roll','A soft band of wandering light.',.65],['weave','Weave','A little sideways uncertainty.',5]];
const position=key=>Math.sqrt(look.effects[key]/cards.find(c=>c[0]===key)[3]);
const valueText=key=>(position(key)*10).toFixed(1);
const say=text=>$('#status').textContent=text;
for(const [i,[key,title,description]] of cards.entries()){
 const section=document.createElement('div');section.className='effect-card';section.innerHTML=`<div class="effect-head"><label for="effect-${key}"><span class="index">0${i+1}</span>${title}</label><output id="value-${key}" for="effect-${key}"></output></div><p>${description}</p><input id="effect-${key}" aria-label="${title} amount" type="range" min="0" max="1000" step="1">`;
 $('#effect-controls').append(section);section.querySelector('input').addEventListener('input',e=>setAmount(key,+e.target.value/1000));
}
function setAmount(key,n){const max=cards.find(c=>c[0]===key)[3];look.effects[key]=Math.min(1,Math.max(0,n))**2*max;sync();render();}
function activePreset(){return Object.keys(EFFECT_PRESETS).find(k=>JSON.stringify(look.effects)===JSON.stringify(EFFECT_PRESETS[k]));}
function sync(){
 for(const [key,title] of cards){const n=position(key),text=valueText(key);$('#effect-'+key).value=Math.round(n*1000);$('#value-'+key).textContent=text;$('#effect-'+key).setAttribute('aria-valuetext',text+' out of 10');const dial=$('#dial-'+key);if(dial){dial.setAttribute('aria-valuenow',Math.round(n*1000));dial.setAttribute('aria-valuetext',text+' out of 10');dial.querySelector('span').textContent=title+' · '+text;}}
 const preset=activePreset();document.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.preset===preset));$('#preset-note').textContent=compare?'Effects bypassed. Your settings are kept.':({off:'A steady picture, without the added effects.',subtle:'A quiet, gently imperfect picture.',exaggerated:'Turn up the character. Let it wander.'}[preset]??'Your own particular kind of imperfect.');
 for(const k of ['scene','phosphor','brightness','room','wear'])$('#'+k).value=look[k];
 for(const k of ['width','seed'])$('#'+k).value=look.effects[k];$('#speed').value=Math.abs(look.effects.speed);if(look.effects.speed!==0)$('#direction').value=look.effects.speed<0?'-1':'1';
 $('#wear-value').textContent=look.wear===0?'Pristine':look.wear<.4?'Lightly used':look.wear<.8?'Worn in':'Well used';
 $('#brightness-value').textContent=Math.round(look.brightness*100)+'%';$('#room-value').textContent=Math.round(look.room*100)+'%';$('#width-value').textContent=Math.round(look.effects.width*100)+'%';$('#seed-value').textContent=look.effects.seed;
 $('#speed-value').textContent=look.effects.speed===0?'Stationary':(1/Math.abs(look.effects.speed)).toFixed(1)+' s / pass';
 $('#power').setAttribute('aria-pressed',power);$('#power').textContent=power?'Power on':'Power off';$('#pause').setAttribute('aria-pressed',paused);$('#pause').textContent=paused?'Resume motion':'Pause motion';$('#compare').setAttribute('aria-pressed',compare);$('#compare').textContent=compare?'Restore effects':'Bypass effects';
 $('#live-light').classList.toggle('paused',paused||!power||failed);$('#transport-label').textContent=failed?'SOURCE PREVIEW':!power?'STANDBY':paused?'STILL PICTURE':'LIVE PICTURE';
}
function dials(){
 $('#chassis-controls').replaceChildren();
 for(const c of manifest.controls){const [u,v]=project(c.center,manifest.camera),r=c.radius*manifest.camera.distance/(manifest.camera.distance-c.center[2])/manifest.camera.viewWidth;const title=cards.find(x=>x[0]===c.id)[1];
  const b=document.createElement('button');b.id='dial-'+c.id;b.className='chassis-dial';b.setAttribute('role','slider');b.setAttribute('aria-label',title+' chassis dial');b.setAttribute('aria-valuemin','0');b.setAttribute('aria-valuemax','1000');b.setAttribute('aria-orientation','horizontal');b.style.left=(u*100)+'%';b.style.top=(v*100)+'%';b.style.width=r*240+'%';b.style.height=r*240*manifest.camera.viewWidth/manifest.camera.viewHeight+'%';b.innerHTML='<span class="dial-tip"></span>';
  let drag=null;
  b.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();b.focus();b.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,n:position(c.id)};b.classList.add('dragging');});
  b.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId)setAmount(c.id,drag.n+(e.clientX-drag.x+drag.y-e.clientY)/180);});
  const stop=()=>{drag=null;b.classList.remove('dragging');};b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);b.addEventListener('lostpointercapture',stop);
  b.addEventListener('keydown',e=>{let n=position(c.id);if(['ArrowRight','ArrowUp'].includes(e.key))n+=e.shiftKey?.1:.01;else if(['ArrowLeft','ArrowDown'].includes(e.key))n-=e.shiftKey?.1:.01;else if(e.key==='Home')n=0;else if(e.key==='End')n=1;else return;e.preventDefault();setAmount(c.id,n);});
  $('#chassis-controls').append(b);
 }
}
function upload(){
 paint(source,look.scene);if(!renderer)return;const g=renderer.gpu.gl;g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,sourceTexture);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,320,240,0,g.RGBA,g.UNSIGNED_BYTE,source.getContext('2d').getImageData(0,0,320,240).data);
}
function fallback(error){
 if(failed)return;failed=true;paused=true;cancelAnimationFrame(frameHandle);if(renderer){try{renderer.dispose();}catch{}}renderer=null;
 const replacement=document.createElement('canvas');replacement.id='screen';replacement.width=1500;replacement.height=1170;replacement.setAttribute('aria-label','Unprocessed source picture; graphics effects unavailable');canvas.replaceWith(replacement);canvas=replacement;
 $('#chassis-controls').replaceChildren();$('#loading').hidden=true;
 for(const el of document.querySelectorAll('.effects input,.lower-controls input,#wear,#phosphor,.fine-grid input,.fine-grid select,[data-preset],#compare,#pause,#save-look,#load-look'))el.disabled=true;
 say('Graphics effects unavailable. Showing the unprocessed picture. '+error.message);sync();render();
}
function render(){
 if(!ready&&!failed)return;
 if(failed){const c=canvas.getContext('2d');c.fillStyle='#141713';c.fillRect(0,0,canvas.width,canvas.height);if(power)c.drawImage(source,180,150,1140,855);return;}
 try {
  const effects=compare?EFFECT_PRESETS.off:look.effects;
  if(power)renderer.renderEncoded(sourceTexture,{display:look.phosphor,spread:.45,drive:.85,beamScale:1.05,transfer:'srgb',effects,time:look.time});
  renderer.draw({wear:look.wear,room:look.room,bounce:2,glass:.26,exposure:look.brightness,power,background:[.0069954102,.0085681256,.0065120908],backgroundFalloff:0,knobValues:cards.map(c=>position(c[0]))});
 }catch(e){fallback(e);}
}
function animate(now){
 if(failed)return;
 if(last!==null&&!paused&&power&&!document.hidden)look.time=Math.min(86400,look.time+(now-last)/1000);last=now;
 if(look.time===86400){paused=true;sync();}
 const moving=!compare&&(look.effects.grain>0||look.effects.weave>0||(look.effects.band>0&&look.effects.speed!==0));
 if(!paused&&power&&!document.hidden&&moving&&now-lastDraw>=1000/30){
  const g=renderer.gpu.gl;let available=true;
  if(fence){const status=g.clientWaitSync(fence,0,0);available=status===g.ALREADY_SIGNALED||status===g.CONDITION_SATISFIED;if(status===g.WAIT_FAILED){g.deleteSync(fence);fence=null;fallback(Error('The graphics device stopped responding.'));return;}}
  if(available){if(fence){g.deleteSync(fence);fence=null;}render();if(failed)return;fence=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);g.flush();lastDraw=now;}
 }
 frameHandle=requestAnimationFrame(animate);
}
function pause(value){paused=value;last=null;sync();if(value)render();}
for(const b of document.querySelectorAll('[data-preset]'))b.onclick=()=>{look.effects=clone(EFFECT_PRESETS[b.dataset.preset]);compare=false;sync();render();};
$('#compare').onclick=()=>{compare=!compare;sync();render();};$('#pause').onclick=()=>pause(!paused);$('#power').onclick=()=>{power=!power;last=null;sync();render();};
for(const k of ['scene','phosphor','brightness','room','wear'])$('#'+k).addEventListener('input',()=>{look[k]=['brightness','room','wear'].includes(k)?+$('#'+k).value:$('#'+k).value;if(k==='scene')upload();sync();render();});
for(const k of ['speed','direction','width','seed'])$('#'+k).addEventListener('input',()=>{if(k==='speed'||k==='direction')look.effects.speed=+$('#speed').value*+$('#direction').value;else look.effects[k]=+$('#'+k).value;sync();render();});
$('#reset').onclick=()=>{look=clone(DEFAULT_LOOK);compare=false;power=true;pause(motion.matches||failed);upload();sync();render();say(failed?'Defaults restored. Graphics effects remain unavailable.':'Instrument reset to its quiet starting point.');};
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('#capture').onclick=()=>{pause(true);render();canvas.toBlob(blob=>{if(blob){download(blob,'aster-73-picture.png');say('Picture saved. Motion is paused at the captured moment.');}else say('The picture could not be saved.');},'image/png');};
$('#save-look').onclick=()=>{pause(true);render();download(new Blob([JSON.stringify(look,null,2)+'\n'],{type:'application/json'}),'aster-73-look.json');say('Look saved with the current picture, settings and paused moment.');};
$('#load-look').onclick=()=>$('#look-file').click();$('#look-file').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{if(file.size>100000)throw Error('Look files must be smaller than 100 KB.');const candidate=checkLook(JSON.parse(await file.text()));look=candidate;compare=false;power=true;pause(true);upload();sync();render();say('Look restored. Resume motion whenever you like.');}catch(error){say('Could not load this look: '+error.message);}};
function suspend(){if(!paused){pause(true);say('Motion paused while the instrument is out of view. Resume when you are ready.');}}
 document.addEventListener('visibilitychange',()=>{last=null;if(document.hidden)suspend();});motion.addEventListener('change',()=>{if(motion.matches){pause(true);say('Motion paused to match your reduced-motion preference.');}});
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frameHandle);if(renderer){if(fence)renderer.gpu.gl.deleteSync(fence);renderer.gpu.gl.deleteTexture(sourceTexture);renderer.dispose();}});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback(Error('The graphics context was lost. Reload to restore the instrument.'));});
sync();paint(source,look.scene);
try{
 renderer=new CabinetRenderer(canvas,320,240);const g=renderer.gpu.gl;sourceTexture=g.createTexture();g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,sourceTexture);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 manifest=await renderer.load('aster-73');if(!failed){upload();dials();ready=true;$('#loading').hidden=true;sync();render();say(motion.matches?'Motion starts paused to match your reduced-motion preference.':'Turn a chassis dial, or use the sliders below.');frameHandle=requestAnimationFrame(animate);}
}catch(e){fallback(e);}
if(new URLSearchParams(location.search).has('test'))window.asterTest={state:()=>({...clone(look),paused,power,compare,failed,ready}),at(time){pause(true);look.time=time;render();},render,loseContext:()=>renderer.gpu.gl.getExtension('WEBGL_lose_context').loseContext(),gpu:()=>renderer?.gpu.info};
