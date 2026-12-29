import {createDisplay} from '../../lib/crt/index.mjs';
import {createGame,step,WIDTH,HEIGHT,HZ} from './game.mjs';
import {paint} from './paint.mjs';
import {ArcadeCabinet,SAFE_MARGIN,surfaceBounds,sourcePoint} from './cabinet.mjs';
import {MENU_ACTION,menuFor} from './menu.mjs';
import {GAMES,PRESETS} from './presets.mjs';
const $=id=>document.getElementById(id), ctx=$('native').getContext('2d',{willReadFrequently:true});
const query=new URLSearchParams(location.search);
let mode=query.get('game')==='flyer'?'flyer':'invaders', game=createGame(mode), look, display, displayIndex=0;
let running=false, started=false, raf=0,last=0,accumulator=0,auto=matchMedia('(pointer:coarse)').matches,nova=false,target,audio;
let menu=menuFor(game),cabinet,manifest,loading=false,configSerial=0,effectTime=0,pictureRaf=0;
$('motion').checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const keys=new Set(),savedLooks={invaders:0,flyer:0};
if(PRESETS[mode].some(p=>p.id===query.get('look')))savedLooks[mode]=PRESETS[mode].findIndex(p=>p.id===query.get('look'));
function status(s){$('status').textContent=s;}
function submit(){display.submit({data:ctx.getImageData(0,0,WIDTH,HEIGHT).data,format:'rgba8-srgb',timestamp:displayIndex/HZ,duration:1/HZ});displayIndex++;}
function fallback(message){cabinet?.dispose();cabinet=null;display?.dispose();display=null;loading=false;$('start').disabled=false;$('arena').classList.remove('crt-active');$('output').value='native';geometry();status('Clean pixels enabled. '+message);}
function paintFrame(){ctx.fillStyle='#020504';ctx.fillRect(0,0,WIDTH,HEIGHT);ctx.save();ctx.translate(WIDTH*SAFE_MARGIN,HEIGHT*SAFE_MARGIN);ctx.scale(1-2*SAFE_MARGIN,1-2*SAFE_MARGIN);ctx.beginPath();ctx.rect(0,0,WIDTH,HEIGHT);ctx.clip();paint(ctx,game,look,menu);ctx.restore();}
function pictureSettings(){return {room:+$('room').value,texture:+$('texture').value,roll:+$('roll').value,speed:look.speed,phosphor:$('phosphor').value,motion:$('motion').checked,time:effectTime,detail:+$('quality').value};}
function draw(){
  if(!display||loading)return;
  if(!$('frame').checked){$('crt').width=960;$('crt').height=720;display.draw();return;}
  display.draw(frame=>cabinet?.draw(frame,pictureSettings()));
}
function geometry(){
  const framed=$('frame').checked&&manifest;
  document.body.classList.toggle('no-frame',!framed);
  const button=framed?surfaceBounds(MENU_ACTION,manifest):{left:SAFE_MARGIN+MENU_ACTION.x/WIDTH*(1-2*SAFE_MARGIN),top:SAFE_MARGIN+MENU_ACTION.y/HEIGHT*(1-2*SAFE_MARGIN),width:MENU_ACTION.width/WIDTH*(1-2*SAFE_MARGIN),height:MENU_ACTION.height/HEIGHT*(1-2*SAFE_MARGIN)};
  const bounds=framed?surfaceBounds({x:0,y:0,width:WIDTH,height:HEIGHT},manifest,0):{left:0,top:0,width:1,height:1};
  for(const [id,rect]of [['start',button],['native',bounds]])for(const [key,value]of Object.entries(rect))$(id).style[key]=value*100+'%';
}
function presentMenu(){
  if(!look)return;paintFrame();if(!display)return;
  try{display.reset();displayIndex=0;for(let i=0;i<12;i++)submit();draw();}catch(error){fallback(error.message);}
}
const manifests=new Map();
function assetURL(id,name){return new URL('../../lib/crt/cabinets/assets/'+id+'/'+name+new URL(import.meta.url).search,import.meta.url);}
async function configure(){
  const serial=++configSerial;loading=true;$('start').disabled=true;
  cabinet?.dispose();cabinet=null;display?.dispose();display=null;displayIndex=0;$('arena').classList.remove('crt-active');paintFrame();
  if(+$('decay').value===1)$('decay').value=2;
  for(const id of ['decay','beam','exposure','roll','texture','room'])$(id+'-value').textContent=id==='decay'?$('decay').value+' ms':Number($(id).value).toFixed(2)+(id==='exposure'?'×':'');
  const id=$('monitor').value;status('Loading monitor…');
  try{
    if(!manifests.has(id)){const response=await fetch(assetURL(id,'manifest.json'));if(!response.ok)throw Error('Monitor unavailable');manifests.set(id,await response.json());}
    if(serial!==configSerial)return;manifest=manifests.get(id);$('housing').src=assetURL(id,'room.png');geometry();
    if($('output').value!=='native'){
      display=createDisplay($('crt'),{width:WIDTH,height:HEIGHT,outputWidth:960,outputHeight:720,sourceHz:HZ,persistence:+$('decay').value/1000,beamSpread:+$('beam').value,exposure:+$('exposure').value});
      for(let i=0;i<12;i++)submit();display.draw(frame=>{cabinet=new ArcadeCabinet(frame.gl,$('crt'));});
      const current=cabinet;await current.load(id);if(serial!==configSerial)return;
      loading=false;draw();$('arena').classList.add('crt-active');
    }
    status('');
  }catch(error){if(serial===configSerial)fallback(error.message);}
  finally{if(serial===configSerial){loading=false;$('start').disabled=false;}}
}
function updateUrl(){const q=new URLSearchParams(location.search);q.set('game',mode);q.set('look',look.id);history.replaceState(null,'','?'+q);}
function selectLook(index){
  if(running)pause();savedLooks[mode]=index;look=PRESETS[mode][index];
  $('decay').value=look.persistence*1000;$('beam').value=look.beamSpread;$('exposure').value=look.exposure;
  for(const id of ['monitor','phosphor','roll','texture','room'])$(id).value=look[id];
  for(const [i,button]of [...$('presets').children].entries())button.setAttribute('aria-pressed',String(i===index));
  configure();updateUrl();
}
function showMenu(kind='ready',present=true){
  menu=menuFor(game,kind);$('start').hidden=false;
  $('start').setAttribute('aria-label',menu.action);$('start').firstElementChild.textContent=menu.action;
  $('menu-announcement').textContent=[menu.title,menu.detail,menu.subtitle].join('. ');
  if(present)presentMenu();
}
function pause(message=''){
  running=false;cancelAnimationFrame(raf);accumulator=0;keys.clear();target=undefined;nova=false;
  $('pause').disabled=game.state!=='playing'||!started;$('pause').textContent='Resume';showMenu(started?'pause':'ready');if(message)status(message);
}
function reset(){pause();status('');game=createGame(mode);started=false;showMenu('ready',false);configure();$('pause').disabled=true;$('pause').textContent='Pause';updateHud();}
function audioUnlock(){if(!$('sound').checked)return;try{audio??=new AudioContext();audio.resume().catch(()=>{});}catch{status('Sound is unavailable in this browser.');}}
function sound(){
  if(!$('sound').checked||audio?.state!=='running')return;
  const tones={fire:[640,.035],hit:[160,.09],hurt:[75,.2],power:[980,.16],nova:[90,.3],wave:[550,.18],boss:[120,.25]};
  for(const event of game.events.slice(0,4)){const [hz,duration]=tones[event]||[300,.1],osc=audio.createOscillator(),gain=audio.createGain();osc.type=event==='fire'?'triangle':'sawtooth';osc.frequency.setValueAtTime(hz,audio.currentTime);osc.frequency.exponentialRampToValueAtTime(hz*.45,audio.currentTime+duration);gain.gain.setValueAtTime(.018,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration);osc.onended=()=>{osc.disconnect();gain.disconnect();};}
}
function updateHud(){$('nova').innerHTML=`Nova <span>×${game.novas}</span>`;$('nova').disabled=!game.novas;}
function start(){
  if(running||loading||$('settings').open)return;if(game.state!=='playing'){reset();const serial=configSerial;const resume=()=>{if(serial!==configSerial)return;if(loading){requestAnimationFrame(resume);return;}start();};requestAnimationFrame(resume);return;}audioUnlock();running=true;started=true;accumulator=0;menu=null;$('start').hidden=true;$('menu-announcement').textContent='';presentMenu();last=performance.now();$('pause').disabled=false;$('pause').textContent='Pause';status('');$('arena').focus({preventScroll:true});raf=requestAnimationFrame(tick);
}
function tick(now){
  if(!running)return;const elapsed=(now-last)/1000;last=now;
  if(elapsed>.2){pause('Paused after a browser stall. Resume when ready.');return;}
  accumulator+=elapsed;if(accumulator>4/HZ){pause('Paused to preserve source history. Try Clean pixels or lower resolution.');return;}
  let changed=false;
  while(accumulator>=1/HZ&&running){
    step(game,{x:+(keys.has('ArrowRight')||keys.has('KeyD'))-+(keys.has('ArrowLeft')||keys.has('KeyA')),y:+(keys.has('ArrowDown')||keys.has('KeyS'))-+(keys.has('ArrowUp')||keys.has('KeyW')),fire:auto||keys.has('Space'),nova,...(target||{})});nova=false;
    paintFrame();sound();if(display)try{submit();}catch(e){fallback(e.message);}
    accumulator-=1/HZ;changed=true;updateHud();if(game.state!=='playing')pause();
  }
  if(changed&&display)try{draw();}catch(e){fallback(e.message);}
  if(running)raf=requestAnimationFrame(tick);
}
function changeGame(next){
  pause();status('');mode=next;game=createGame(mode);started=false;showMenu('ready',false);
  document.querySelectorAll('[data-game]').forEach(b=>{b.classList.toggle('active',b.dataset.game===mode);b.setAttribute('aria-pressed',String(b.dataset.game===mode));});
  $('description').textContent=GAMES[mode].description;$('instructions').textContent=GAMES[mode].controls;
  $('arena').setAttribute('aria-label',GAMES[mode].title+'. '+GAMES[mode].controls);$('native').setAttribute('aria-label',GAMES[mode].title+' game scene');
  $('presets').replaceChildren();
  PRESETS[mode].forEach((p,i)=>{const b=document.createElement('button');b.className='preset';b.innerHTML=`<span class="swatches">${[...p.sky,p.terrain[2],p.accent,p.hot].map(color=>`<i style="--swatch:${color}"></i>`).join('')}</span><b>${p.name}</b><small>${p.subtitle}</small><em>${p.tag}</em>`;b.onclick=()=>selectLook(i);$('presets').append(b);});
  selectLook(savedLooks[mode]);updateHud();$('pause').disabled=true;$('pause').textContent='Pause';document.title=GAMES[mode].title+' · Afterlight arcade';
}
function updateAuto(){$('auto').textContent='Auto fire: '+(auto?'on':'off');$('auto').setAttribute('aria-pressed',String(auto));}
geometry();
function menuFocus(focused){if(menu&&menu.focused!==focused){menu.focused=focused;presentMenu();}}
$('start').onfocus=()=>menuFocus(true);$('start').onblur=()=>menuFocus(false);
$('start').onpointerenter=()=>menuFocus(true);$('start').onpointerleave=()=>menuFocus(document.activeElement===$('start'));
$('start').onclick=start;$('pause').onclick=()=>running?pause():start();$('restart').onclick=()=>{$('settings').close();reset();};
$('nova').onclick=()=>{if(running)nova=true;};$('auto').onclick=()=>{auto=!auto;updateAuto();};
document.querySelectorAll('[data-game]').forEach(b=>b.onclick=()=>changeGame(b.dataset.game));
for(const id of ['decay','beam','exposure','output','monitor'])$(id).onchange=()=>{if(running)pause();configure();};
for(const id of ['decay','beam','exposure'])$(id).oninput=()=>{$(id==='decay'?'decay-value':id==='beam'?'beam-value':'exposure-value').textContent=id==='decay'?$(id).value+' ms':Number($(id).value).toFixed(2)+(id==='exposure'?'×':'');};
for(const id of ['roll','texture','room','phosphor','quality','motion'])$(id).onchange=()=>{if(running)pause();for(const name of ['roll','texture','room'])$(name+'-value').textContent=Number($(name).value).toFixed(2);try{draw();}catch(e){fallback(e.message);}};
$('sound').onchange=audioUnlock;$('frame').onchange=()=>{if(running)pause();geometry();try{draw();}catch(e){fallback(e.message);}};
function openSettings(){if(running)pause();$('settings').showModal();}
$('settings-button').onclick=openSettings;$('close-settings').onclick=()=>$('settings').close();$('settings').addEventListener('close',()=>$('arena').focus({preventScroll:true}));
document.addEventListener('keydown',e=>{
  if($('settings').open)return;
  if(e.code==='Escape'&&!e.repeat){e.preventDefault();openSettings();return;}
  if(e.target.closest('input,select,summary')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='Enter'&&!running&&!e.target.closest('button')){e.preventDefault();if(!e.repeat)start();return;}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code)){
    if(e.code==='Space'&&e.target.closest('button'))return;e.preventDefault();if(e.code==='Space'&&!running&&!e.repeat)start();
    if(running){keys.add(e.code);if(e.code!=='Space')target=undefined;}
  }else if(e.code==='KeyP'&&!e.repeat&&started){e.preventDefault();if(running)pause();else if(game.state==='playing')start();}
  else if(e.code==='KeyX'&&!e.repeat&&running){e.preventDefault();nova=true;}
});
document.addEventListener('keyup',e=>keys.delete(e.code));
function steer(e){if(!running||e.target.closest('button'))return;const b=$('arena').getBoundingClientRect(),u=(e.clientX-b.left)/b.width,v=(e.clientY-b.top)/b.height;
 const point=$('frame').checked&&manifest?sourcePoint(u,v,manifest):[u,v].map(n=>(n-SAFE_MARGIN)/(1-2*SAFE_MARGIN));if(!point||point.some(n=>n<0||n>1))return;target={targetX:point[0]*WIDTH,targetY:point[1]*HEIGHT};}
$('arena').onpointerdown=e=>{if(!running||e.target.closest('button'))return;$('arena').focus({preventScroll:true});$('arena').setPointerCapture(e.pointerId);if(e.pointerType==='touch'){auto=true;updateAuto();}steer(e);};
$('arena').onpointermove=steer;$('arena').onpointercancel=()=>{target=undefined;};
window.addEventListener('blur',()=>{keys.clear();if(running)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pause();});
$('crt').addEventListener('webglcontextlost',e=>{e.preventDefault();if(running)pause();fallback('Graphics context lost; reload to restore CRT.');});
window.addEventListener('pagehide',()=>{cancelAnimationFrame(raf);cancelAnimationFrame(pictureRaf);++configSerial;cabinet?.dispose();display?.dispose();audio?.close();});
changeGame(mode);updateAuto();
let pictureLast=null,pictureDraw=0;
function pictureTick(now){
 if(pictureLast!==null&&!document.hidden&&$('motion').checked)effectTime=Math.min(86400,effectTime+Math.min(.1,(now-pictureLast)/1000));pictureLast=now;
 if(!running&&!loading&&!document.hidden&&!$('settings').open&&$('motion').checked&&now-pictureDraw>1000/24){try{draw();}catch(e){fallback(e.message);}pictureDraw=now;}
 pictureRaf=requestAnimationFrame(pictureTick);
}
pictureRaf=requestAnimationFrame(pictureTick);
function lightSamples(){
  let result;display.draw(frame=>{
    const g=frame.gl,f=g.createFramebuffer(),points=[[230,210],[470,320],[600,210],[700,450]];
    const read=()=>points.map(([x,y])=>{const pixel=new Float32Array(4);g.readPixels(x,y,1,1,g.RGBA,g.FLOAT,pixel);return [...pixel].slice(0,3);});
    g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,frame.texture,0);const source=read();
    cabinet.draw(frame,pictureSettings());g.bindFramebuffer(g.FRAMEBUFFER,cabinet.tintTarget.f);result={source,tinted:read()};g.deleteFramebuffer(f);
  });draw();return result;
}
if(query.has('test'))window.arcadeTest={snapshot:()=>structuredClone(game),state:()=>({running,mode,look:look.id,output:$('output').value,displayIndex,loading,monitor:$('monitor').value,effectTime,picture:pictureSettings(),menu:menu?structuredClone(menu):null}),load:g=>{pause();game=structuredClone(g);showMenu('pause',false);configure();},lightSamples,at:time=>{effectTime=time;draw();},sourcePoint:(u,v)=>sourcePoint(u,v,manifest),loseContext:()=>$('crt').getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext()};
