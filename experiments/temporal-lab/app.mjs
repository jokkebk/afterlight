import {Temporal} from './gpu.mjs';
import {referenceImage,metrics,schedule,energySweep} from './model.mjs';
const $=id=>document.getElementById(id);
let left,right,p,alternative=2,preset='reading',playing=false,busy=false,cursor=0,last=[0,1/60],origin=0,frames=0,started=0,playCycle=0;
const state={model:'temporal-0.1',created:new Date().toISOString(),environment:{userAgent:navigator.userAgent,dpr:devicePixelRatio,screen:{width:screen.width,height:screen.height}}};
const presets={
 reading:{p:{scene:'scroll',tau:.002,sourceHz:60},mode:2,title:'Reading is a product choice',guide:'Press Play and compare scrolling text. The right side deliberately omits afterglow for a stable modern reading surface. Neither view should be judged from a still frame alone.',right:'Stable reading · no afterglow',caption:'Current source image held continuously. This is an intentional practical override.'},
 motion:{p:{scene:'bar',tau:.024,sourceHz:60},mode:2,title:'Persistence changes motion, not just glow',guide:'Press Play and watch the space behind the moving bar. The left side retains emitted light after the source moves; the right side has no afterglow. These are two different experiences, not competing accuracy claims.',right:'Modern motion · no afterglow',caption:'The moving source without temporal persistence, provided as a practical alternative.'},
 pulse:{p:{scene:'pulse',tau:.002,sourceHz:60},mode:1,title:'A short pulse can fall between samples',guide:'This scene starts frozen on the flash. Compare the bright regions, then change simulated cadence or press Play. The right side samples light only at the interval end and can miss energy. Exposure integration on the left accounts for the whole interval.',right:'Instantaneous-sample shortcut',caption:'Same event history, sampled only at the interval end. It can lose or exaggerate short-pulse energy.'}
};
function info(message){$('status').textContent=message;}
function showReport(){const data={...state};if(data.energySweep)data.energySweep={cases:data.energySweep.length,maxIntegratedRelativeError:Math.max(...data.energySweep.map(r=>r.relativeEnergyError)),shortPulse:data.energySweep.filter(r=>r.scene==='pulse'&&r.tau===.002)};$('report').textContent=JSON.stringify(data,null,2);}
function pause(){playing=false;$('play').textContent='Play comparison';}
function step(a,b){left.step(a,b,p,0);right.step(a,b,p,alternative);cursor=b;last=[a,b];}
function draw(){left.draw();right.draw();$('parameters').textContent=`τ ${(p.tau*1000).toFixed(0)} ms · source ${p.sourceHz} Hz · simulated output ${$('rate').value} Hz`;$('simtime').textContent=`Simulation ${cursor.toFixed(3)} s`;}
function seek(t){left.reset();right.reset();cursor=0;for(const [a,b] of schedule(+$('rate').value,t))step(a,b);draw();}
function setup(name){pause();preset=name;const s=presets[name];p={...s.p};alternative=s.mode;for(const k of Object.keys(presets))$(k).setAttribute('aria-pressed',String(k===name));$('guide-title').textContent=s.title;$('guide-body').textContent=s.guide;$('right-title').textContent=s.right;$('right-caption').textContent=s.caption;seek(name==='pulse'?(Math.floor(.5*+$('rate').value)+1)/+$('rate').value:.75);info('Paused on a representative frame. Press Play to inspect motion.');}
function animate(now){if(playing&&!busy){const elapsed=now/1000-origin,target=elapsed%2,dt=1/+$('rate').value;if(Math.floor(elapsed/2)!==playCycle){left.reset();right.reset();cursor=0;last=null;playCycle=Math.floor(elapsed/2);}let count=0;while(cursor+dt<=target&&count++<12)step(cursor,cursor+dt);draw();frames++;if(now-started>500)$('cadence').textContent=`Browser callbacks ≈ ${(frames*1000/(now-started)).toFixed(0)}/s (not a panel measurement)`;}requestAnimationFrame(animate);}
function lock(v){busy=v;for(const e of document.querySelectorAll('button,select'))e.disabled=v;}
async function operation(f){if(busy)return;pause();lock(true);try{await f();}catch(e){$('error').textContent=e.stack||e.message;info('Operation failed; see the error above.');}finally{lock(false);}}
async function compare(){if(!last){info("No completed interval yet. Play briefly, then freeze again.");return;}const [a,b]=last,ref=referenceImage(a,b,p),out=left.read();state.currentCheck={preset,params:{...p},interval:[a,b],integratedVsDirect:metrics(ref,out),alternativeVsIntegrated:metrics(ref,right.read()),alternative:alternative===1?'instantaneous sample':'no afterglow: intentionally different model'};showReport();info('Frozen. Numerical errors compare linear light before viewing exposure and clipping.');}
try{
 left=new Temporal($('left'));right=new Temporal($('right'));state.environment.webgl=left.spatial.info;
 for(const name of Object.keys(presets))$(name).onclick=()=>{if(!busy)setup(name);};
 $('rate').onchange=()=>setup(preset);
 $('play').onclick=()=>{if(playing){pause();info('Paused.');}else{playing=true;origin=performance.now()/1000-cursor;started=performance.now();frames=0;playCycle=0;$('play').textContent='Pause comparison';info('Playing. Simulated intervals are advanced independently of browser callbacks.');}};
 $('restart').onclick=()=>{pause();seek(1/+$('rate').value);info('History cleared. Press Play to start from the beginning.');};
 $('capture').onclick=()=>operation(compare);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
 $('validate').onclick=()=>operation(async()=>{
  const cases=[{name:'short pulse',tau:.002,scene:'pulse',sourceHz:60,hz:144,end:.509},{name:'scroll at mismatched cadence',tau:.024,scene:'scroll',sourceHz:60,hz:50},{name:'long tail',tau:.06,scene:'bar',sourceHz:50,hz:144},{name:'steady short response',tau:.002,scene:'steady',sourceHz:60,hz:59.94},{name:'jittered intervals',tau:.016,scene:'bar',sourceHz:60,hz:60,jitter:true}];
  const results=[];
  for(const c of cases){info('Checking '+c.name+'…');await new Promise(r=>requestAnimationFrame(r));left.reset();let interval;for(const [a,b] of schedule(c.hz,c.end??.537,c.jitter)){left.step(a,b,c,0);interval=[a,b];}const ref=referenceImage(...interval,c),m=metrics(ref,left.read());results.push({name:c.name,params:c,interval,metrics:m,pass:m.maxAbsolute<.001&&m.rmse<.0001});}
  state.validation={purpose:'Finite-history CPU reference versus GPU state recurrence and interval integration; not physical calibration.',thresholds:{maxAbsolute:.001,rmse:.0001},pass:results.every(r=>r.pass),results};
  state.energySweep=energySweep();info('Measuring the temporal GPU update…');state.timing=await left.benchmark({scene:'scroll',tau:.024,sourceHz:60});
  setup(preset);await compare();state.saved=new Date().toISOString();showReport();
  const response=await fetch('/api/results',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(state,null,2)});if(!response.ok)throw Error('Could not save the run.');const saved=await response.json();info(`${state.validation.pass?'All GPU checks passed.':'GPU discrepancies found.'} Saved ${saved.path}`);
 });
 setup('reading');requestAnimationFrame(animate);
}catch(e){$('error').textContent=e.stack||e.message;info('The temporal lab could not start.');}
