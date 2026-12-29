import {SW,SH,fixture,metrics} from './model.mjs';
import {GPU} from './gpu.mjs';
const $=id=>document.getElementById(id),state={model:'spatial-0.1',created:new Date().toISOString(),environment:{userAgent:navigator.userAgent,dpr:devicePixelRatio,screen:{width:screen.width,height:screen.height}},benchmarks:[],validation:null,sweep:null};
let gpu,refPixels,fastPixels,source,params,w,h,busy=false,requestID=0,currentID=0,focus=[.5,.5];
const worker=new Worker('./worker.mjs',{type:'module'}),pending=new Map();
worker.onmessage=({data})=>{const cb=pending.get(data.id);pending.delete(data.id);if(cb)data.error?cb.reject(Error(data.error)):cb.resolve(data);};worker.onerror=e=>{for(const cb of pending.values())cb.reject(Error(e.message));pending.clear();};
function reference(source,w,h,params){return new Promise((resolve,reject)=>{const id=++requestID;pending.set(id,{resolve,reject});worker.postMessage({id,source,w,h,params});});}
function controls(){return {sx:+$('sx').value,sy:+$('sy').value,pitch:+$('pitch').value,phase:.13,fill:.8,shift:+$('shift').value,mask:$('mask').checked};}
function setBusy(b){busy=b;for(const e of document.querySelectorAll('button,select,input'))if(!['view','wipe','exposure'].includes(e.id))e.disabled=b;}
function fatal(e){$('failure').textContent=e.stack||e.message;status('The operation failed; see the error above.');setBusy(false);}
function status(s){$('status').textContent=s;}
function display(){if(!refPixels)return;const view=+$('view').value,split=+$('wipe').value;$('split-marker').hidden=view!==0;$('split-marker').style.left=`${split*100}%`;gpu.display(view,split,+$('exposure').value);const cx=$('zoom').getContext('2d');cx.imageSmoothingEnabled=false;const rw=24,rh=16,x=Math.max(0,Math.min(w-rw,Math.floor(focus[0]*w-rw/2))),y=Math.max(0,Math.min(h-rh,Math.floor(focus[1]*h-rh/2)));cx.drawImage($('screen'),x,y,rw,rh,0,0,240,160);}
function report(){const s={model:state.model,environment:state.environment,current:state.current,benchmarks:state.benchmarks,validation:state.validation,sweep:state.sweep?{cases:state.sweep.records.length,summary:state.sweep.summary}:null};$('report').textContent=JSON.stringify(s,null,2);}
async function recompute(){const version=++currentID;params=controls();w=+$('resolution').value;h=Math.round(w*SH/SW);source=fixture($('fixture').value);gpu.resize(w,h);gpu.upload(gpu.source,SW,SH,source);status('Computing the integrated CPU reference…');const r=await reference(source,w,h,params);if(version!==currentID)return;refPixels=r.pixels;gpu.upload(gpu.ref.t,w,h,refPixels);renderFast(r.ms);}
function renderFast(cpuMs=state.current?.referenceMs){const quality=+$('quality').value;gpu.render(params,quality);fastPixels=gpu.read();const m=metrics(refPixels,fastPixels);state.current={fixture:$('fixture').value,width:w,height:h,params:{...params},quality:['coupled','decoupled','point','cached'][quality],referenceMs:cpuMs,metrics:m};$('rmse').textContent=m.rmse.toExponential(3);$('maxError').textContent=m.maxAbsolute.toExponential(3);$('cpuTime').textContent=cpuMs.toFixed(1)+' ms';$('sampling').textContent=`${w} × ${h} samples · ${devicePixelRatio}× browser pixel ratio`;$('method').textContent=['A integrates signal and mask together over each output pixel. Same model as the CPU reference, evaluated in GPU float arithmetic.','B multiplies the integrated signal by average mask coverage. It drops correlation between fine signal detail and the mask.','C samples the mask once per output pixel. It is a deliberately inexpensive baseline that may alias.','D caches the coupled integration weights until display settings or output size change. It preserves this model while reducing per-frame math.'][quality];display();status('Ready. Spatial comparison only; no physical-fidelity score is implied.');report();}
async function operation(fn){if(busy)return;setBusy(true);try{await fn();}catch(e){fatal(e);}finally{setBusy(false);}}
const tick=()=>new Promise(r=>requestAnimationFrame(r));
function download(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
try{
 gpu=new GPU($('screen'));state.environment.webgl=gpu.info;
 for(const id of ['sx','sy','pitch','shift','exposure'])$(id).addEventListener('input',()=>{$(id+'Value').textContent=(+$(id).value).toFixed(2);if(id==='exposure')display();});
 for(const id of ['fixture','resolution','sx','sy','pitch','shift','mask'])$(id).addEventListener('change',()=>operation(recompute));
 $('quality').addEventListener('change',()=>operation(()=>renderFast()));
 for(const id of ['view','wipe'])$(id).addEventListener('input',display);
 $('screen').addEventListener('pointermove',e=>{
  const r=e.currentTarget.getBoundingClientRect();
  focus=[Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];
  if(+$('view').value===0&&e.pointerType!=='touch')$('wipe').value=String(focus[0]);
  display();
 });
 $('compare').onclick=()=>operation(recompute);
 for(const [id,scene] of Object.entries({'scene-color':{fixture:'reader',resolution:'768',pitch:.9,mask:true,quality:'3'},'scene-mono':{fixture:'mono',resolution:'768',pitch:.9,mask:false,quality:'3'},'scene-stress':{fixture:'patterns',resolution:'384',pitch:.45,mask:true,quality:'2'}}))$(id).onclick=()=>operation(async()=>{for(const [key,value] of Object.entries(scene)){if(key==='mask')$(key).checked=value;else $(key).value=String(value);}for(const [key,value] of Object.entries({sx:.3,sy:.25,shift:0,exposure:.7}))$(key).value=String(value);for(const key of ['sx','sy','pitch','shift','exposure'])$(key+'Value').textContent=(+$(key).value).toFixed(2);$('view').value='0';$('wipe').value='.5';await recompute();});
 $('benchmark').onclick=()=>operation(async()=>{
  const results=[];for(let q=0;q<4;q++){status(`Measuring implementation ${'ABCD'[q]}…`);await tick();const timing=await gpu.benchmark(params,q);gpu.render(params,q);const m=metrics(refPixels,gpu.read());results.push({cachedWeightsBuildMs:q===3?gpu.weightsBuildMs:null,method:['coupled','decoupled','point','cached'][q],metrics:m,...timing});}
  state.benchmarks.push({fixture:$('fixture').value,width:w,height:h,params:{...params},results});$('costs').innerHTML='<table><thead><tr><th>Method</th><th>GPU median</th><th>CPU submission median</th><th>Linear RMSE</th></tr></thead><tbody>'+results.map(r=>`<tr><td>${r.method}</td><td>${r.gpuMs?r.gpuMs.median.toFixed(3)+' ms':'Unavailable'}</td><td>${r.cpuSubmissionMs.median.toFixed(3)} ms</td><td>${r.metrics.rmse.toExponential(3)}</td></tr>`).join('')+'</tbody></table>';renderFast();status('Cost comparison complete. GPU execution and CPU submission are reported separately.');
 });
 $('validate').onclick=()=>operation(async()=>{
  const cases=[{name:'mono reader',kind:'reader',width:384,mask:false,pitch:.9,shift:0,sx:.3,sy:.25},{name:'color fractional',kind:'reader',width:766,mask:true,pitch:.9,shift:.275,sx:.3,sy:.25},{name:'subpixel mask',kind:'patterns',width:192,mask:true,pitch:.35,shift:.725,sx:.6,sy:.6},{name:'isolated impulse',kind:'impulse',width:384,mask:true,pitch:2.3,shift:.2,sx:.15,sy:.15},{name:'white field',kind:'white',width:384,mask:true,pitch:.7,shift:0,sx:.3,sy:.25}];
  const records=[];for(const c of cases){status('Validating '+c.name+'…');const p={...params,...c},hh=Math.round(c.width*SH/SW),s=fixture(c.kind),r=await reference(s,c.width,hh,p);gpu.resize(c.width,hh);gpu.upload(gpu.source,SW,SH,s);for(const q of [0,3]){gpu.render(p,q);const m=metrics(r.pixels,gpu.read());records.push({name:c.name,method:q===0?'coupled':'cached',metrics:m,pass:m.maxAbsolute<.0003&&m.rmse<.00003});}await tick();}
  state.validation={purpose:'GPU coupled and cached integration vs CPU reference. Checks implementation agreement, not physical validity.',thresholds:{maxAbsolute:.0003,rmse:.00003},pass:records.every(r=>r.pass),records};await recompute();status(state.validation.pass?'All ten GPU agreement checks passed.':'GPU agreement checks found discrepancies. Inspect the results before relying on the fast paths.');
 });
 $('sweep').onclick=()=>operation(async()=>{
  const records=[];for(const width of [192,384,766])for(const pitch of [.45,.9,1.8])for(const shift of [0,.375])for(const kind of ['reader','patterns']){
   status(`Approximation sweep ${records.length+1}/36…`);const hh=Math.round(width*SH/SW),p={sx:.3,sy:.25,pitch,phase:.13,fill:.8,shift,mask:true},s=fixture(kind),r=await reference(s,width,hh,p);gpu.resize(width,hh);gpu.upload(gpu.source,SW,SH,s);const methods={};for(let q=0;q<4;q++){gpu.render(p,q);methods[['coupled','decoupled','point','cached'][q]]=metrics(r.pixels,gpu.read());}records.push({width,height:hh,pitch,shift,fixture:kind,methods});await tick();
  }
  const summary={};for(const method of ['coupled','decoupled','point','cached']){const sorted=[...records].sort((a,b)=>a.methods[method].rmse-b.methods[method].rmse);summary[method]={medianCaseRmse:sorted[Math.floor(sorted.length/2)].methods[method].rmse,worst:sorted.at(-1)};}
  state.sweep={fixedParams:{sx:.3,sy:.25,phase:.13,fill:.8,mask:true},records,summary};await recompute();status('36-case approximation sweep complete. The results cover these fixtures and parameters only.');
 });
 $('export').onclick=()=>operation(async()=>{state.saved=new Date().toISOString();const body=JSON.stringify(state,null,2);try{const r=await fetch('/api/results',{method:'POST',headers:{'Content-Type':'application/json'},body});if(!r.ok)throw Error('Save endpoint unavailable');const j=await r.json();status('Saved '+j.path);}catch{download('crt-spatial-measurements.json',new Blob([body],{type:'application/json'}));status('Downloaded measurements.');}});
 $('png').onclick=()=>{$('screen').toBlob(b=>{if(b)download('crt-spatial-comparison.png',b);});};
 $('screen').addEventListener('webglcontextlost',e=>{e.preventDefault();fatal(Error('WebGL context lost. Reload to restart the experiment.'));});
 await operation(recompute);
}catch(e){fatal(e);}
