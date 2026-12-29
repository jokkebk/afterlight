import {validateOptics} from './validate-optics.mjs';
import {excitation,colorReference} from './model.mjs';
import {metrics} from '../spatial-lab/model.mjs';
import {ColorRenderer} from './gpu.mjs';
const $=s=>document.querySelector(s);
$('#run').onclick=async()=>{let renderer;$('#run').disabled=true;try{const cases=[];for(const [name,display,spread,phase,transfer] of [['independent color guns','rgb',1,.13,'srgb'],['fractional soft mask','soft',.65,.43,'power'],['unmasked RGB','clean',0,0,'srgb'],['shared green spot','green',.85,0,'srgb'],['shared amber spot','amber',1,0,'power'],['dark RGB','rgb',.7,-.27,'srgb']]){
 $('#status').textContent=name;await new Promise(r=>setTimeout(r,0));const sw=16,sh=12,w=53,h=41,p={display,spread,phase,transfer,gamma:2.4,drive:.85};const bytes=Uint8ClampedArray.from({length:sw*sh*4},(_,i)=>i%4===3?255:name==='dark RGB'?0:(i*73+(i>>4)*31)%256);const src=excitation(bytes,p);renderer=new ColorRenderer($('#screen'),sw,sh,w,h);renderer.render(src,p);renderer.draw();const m=metrics(colorReference(src,sw,sh,w,h,p),renderer.read());cases.push({name,source:[sw,sh],output:[w,h],parameters:p,...m,pass:m.maxAbsolute<.00002});renderer.dispose();renderer=null;}
 // Exercise reuse, parameter invalidation, and changing input in the same renderer.
 renderer=new ColorRenderer($('#screen'),16,12,53,41);
 for(const [n,display] of ['rgb','soft','rgb'].entries()){
  const p={display,spread:.8,phase:.17,transfer:'srgb',gamma:2.4,drive:.85},bytes=Uint8ClampedArray.from({length:16*12*4},(_,i)=>i%4===3?255:(i*31+n*43)%256),src=excitation(bytes,p);
  renderer.render(src,p);renderer.render(src,p);const m=metrics(colorReference(src,16,12,53,41,p),renderer.read());cases.push({name:'reused beam caches '+n,parameters:p,...m,pass:m.maxAbsolute<.00002});
 }
 // The displaced red/blue guns sample black beyond the active raster.
 for(const display of ['clean','green']){
  const p={display,spread:.65,phase:0,convergence:.8};
  const source=excitation(Uint8ClampedArray.from({length:16*12*4},(_,i)=>(i*31+1)%256),p);
  const displaced=source.slice();
  if(display==='clean')for(let y=0;y<12;y++)for(let x=0;x<16;x++){
   const shift=.8*Math.min(1,((x-7.5)/8)**2+((y-5.5)/6)**2),i=(16*y+x)*4;
   displaced[i]+=shift*((x?source[i-4]:0)-source[i]);
   displaced[i+2]+=shift*((x<15?source[i+6]:0)-source[i+2]);
  }
  renderer.render(source,p);
  const m=metrics(colorReference(displaced,16,12,53,41,p),renderer.read());
  cases.push({name:'edge convergence '+display,parameters:p,...m,pass:m.maxAbsolute<.00002});
 }
 renderer.dispose();renderer=null;
 const opticsCases=await validateOptics($('#screen'),name=>$('#status').textContent=name);
 const result={opticsModel:'surface-0.3',opticsCases,model:'color-0.1',kind:'validation',browser:navigator.userAgent,cases,allPass:[...cases,...opticsCases].every(c=>c.pass),notes:'CPU reference uses full-support spatial integrals; GPU uses existing 15-tap cached reconstruction and a new five-bank sum. Surface comparisons include projection, blur, reflection and linear-light composition. No physical calibration or performance measurement.'};$('#report').textContent=JSON.stringify(result,null,2);const response=await fetch('/api/results',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(result)});if(!response.ok)throw Error('Result save failed');const saved=await response.json();$('#status').textContent=(result.allPass?'PASS':'FAIL')+` · ${cases.length} color + ${opticsCases.length} surface cases · ${saved.path}`;
 }catch(e){$('#status').textContent='ERROR: '+e.message;}finally{renderer?.dispose();$('#run').disabled=false;}};
