import './studio.mjs';
import {MotionRenderer} from './gpu.mjs';
import {makeSource} from './source.mjs';
const $=id=>document.getElementById(id);
const scenes={orbit:['ORBITAL / RASTERIZED WIREFRAME','Three paths, three bright travelers. Watch the light soften behind them.'],arcade:['RICOCHET / MOVING SPRITE','A bright square crosses a quiet court. Try a longer persistence.'],scroll:['TYPE IN MOTION / BITMAP SOURCE','Small letters on the move. Compare a narrow beam and a steady image.'],strokes:['BEAM STUDY / FIVE DRIVE LEVELS','Identical geometry, increasing drive from left to right. Compare fixed beam.']};
let renderer,source,scene='orbit',playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,frame=0,last=null,accumulator=0,busy=false,fatal=false;
let callbacks=0,callbackStart=performance.now();
function params(){return {tau:Math.max(.002,+$('decay').value/1000),persistence:+$('decay').value>0,broadening:+$('spread').value};}
function playback(){ $('play').textContent=playing?'Pause':'Play';$('play-state').textContent=playing?'LIVE':'PAUSED';$('lamp').classList.toggle('paused',!playing);last=null;accumulator=0;callbacks=0;callbackStart=performance.now();}
function create(){renderer?.dispose();const w=+$('resolution').value;renderer=new MotionRenderer($('screen'),192,120,w,w*120/192);}
function status(){ $('status').textContent=$('fixed').checked?'Fixed narrow beam · same excitation and persistence':`${+$('decay').value?$('decay').value+' ms afterglow':'No afterglow'} · brightness-dependent beam · ${$('source-rate').value} Hz source`;}
function draw(){renderer.reconstruct($('fixed').checked);renderer.draw(.9);$('clock').textContent=(frame/+$('output-rate').value).toFixed(3)+' s';status();}
function step(){const hz=+$('output-rate').value;renderer.advance(source,frame/hz,(frame+1)/hz,params());frame++;}
function reset(){source=makeSource(scene,+$('source-rate').value,+$('drive').value,$('tint').value);renderer.reset();frame=0;step();draw();last=null;accumulator=0;}
function fail(error){fatal=true;playing=false;playback();$('failure').hidden=false;$('failure').textContent='The preview stopped: '+error.message+' Reload to restore the graphics context.';for(const el of document.querySelectorAll('button,input,select'))el.disabled=true;}
function safely(fn){try{fn();}catch(error){fail(error);}}
function animate(now){
  if(playing&&!busy&&!fatal){
    if(last!==null){const elapsed=(now-last)/1000;if(elapsed>.25){playing=false;playback();$('status').textContent='Paused after a browser stall. Press Play to continue from here.';}else{
      accumulator+=elapsed;const dt=1/+$('output-rate').value;let count=0;
      safely(()=>{while(accumulator>=dt&&count<12){step();accumulator-=dt;count++;}if(count)draw();});
      if(accumulator>=dt){playing=false;playback();$('status').textContent='Paused: this output setting exceeded the playback budget. Try a smaller computed output.';}
    }}last=now;
    callbacks++;if(now-callbackStart>1000){$('cadence').textContent=`Observed browser callbacks ≈ ${Math.round(callbacks*1000/(now-callbackStart))}/s. Simulation uses ${$('output-rate').value} output intervals/s; physical panel refresh is unmeasured.`;callbacks=0;callbackStart=now;}
  }else last=null;
  requestAnimationFrame(animate);
}
try{
  create();reset();playback();
  document.querySelectorAll('[data-scene]').forEach(button=>button.onclick=()=>safely(()=>{scene=button.dataset.scene;document.querySelectorAll('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));$('scene-title').textContent=scenes[scene][0];$('caption').textContent=scenes[scene][1];reset();}));
  $('play').onclick=()=>{playing=!playing;playback();};
  $('step').onclick=()=>safely(()=>{playing=false;playback();step();draw();});
  $('restart').onclick=()=>safely(reset);
  $('fixed').onchange=()=>safely(draw);
  for(const id of ['spread','decay','drive'])$(id).oninput=()=>safely(()=>{$('spread-value').textContent=Math.round(+$('spread').value*100)+'%';$('decay-value').textContent=+$('decay').value?$('decay').value+' ms':'Off';$('drive-value').textContent=Math.round(+$('drive').value*100)+'%';reset();});
  for(const id of ['tint','source-rate','output-rate'])$(id).onchange=()=>safely(reset);
  $('resolution').onchange=()=>safely(()=>{create();reset();});
  $('capture').onclick=async()=>{
    if(busy||fatal)return;playing=false;playback();busy=true;$('capture').disabled=true;
    try{draw();const record={model:'motion-0.1',kind:'capture',scene,sourceHz:source.hz,outputHz:+$('output-rate').value,interval:[(frame-1)/+$('output-rate').value,frame/+$('output-rate').value],params:params(),drive:+$('drive').value,tint:$('tint').value,fixed:$('fixed').checked,output:[$('screen').width,$('screen').height],exposure:.9,physicalCalibration:false,image:$('screen').toDataURL('image/png')};
      const response=await fetch('/api/results',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(record)});if(!response.ok)throw Error('Could not save the frame. Start the motion lab with its serve.py script.');const result=await response.json();$('status').textContent='Saved '+result.image+' and its rendering settings.';
    }catch(error){$('status').textContent=error.message;}finally{busy=false;$('capture').disabled=false;}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden){playing=false;playback();}});
  $('screen').addEventListener('webglcontextlost',event=>{event.preventDefault();fail(Error('WebGL context lost.'));});
  requestAnimationFrame(animate);
}catch(error){fail(error);}

if(!['localhost','127.0.0.1'].includes(location.hostname))$('capture').onclick=()=>{playing=false;playback();$('screen').toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='afterlight-motion.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');};
