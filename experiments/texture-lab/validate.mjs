import {createEffects,EFFECT_PRESETS} from '../../lib/crt/index.mjs';
import {effectReference} from '../../lib/crt/effects-model.mjs';
const $=s=>document.querySelector(s);
const stats=a=>{a.sort((x,y)=>x-y);return a.length?{median:a[Math.floor(a.length/2)],p95:a[Math.min(a.length-1,Math.ceil(a.length*.95)-1)],samples:a.length}:null;};
$('#run').onclick=async()=>{
 $('#run').disabled=true;const cases=[];let effects,g;const textures=[];let framebuffer;
 try{
  g=$('#screen').getContext('webgl2');effects=createEffects(g);framebuffer=g.createFramebuffer();
  const texture=(w,h,data)=>{const t=g.createTexture();textures.push(t);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,t);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,w,h,0,g.RGBA,g.FLOAT,data);return t;};
  const fixture=(w,h)=>{const data=new Float32Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set([((x*7+y*3)%101)/100,x<w/2?.02:.92,y/h,1],(y*w+x)*4);return data;};
  const read=(t,w,h)=>{const data=new Float32Array(w*h*4);g.bindFramebuffer(g.FRAMEBUFFER,framebuffer);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);g.readPixels(0,0,w,h,g.RGBA,g.FLOAT,data);return data;};
  const compare=(a,b)=>{let max=0,squared=0;for(let i=0;i<a.length;i++)if(i%4!==3){const delta=Math.abs(a[i]-b[i]);max=Math.max(max,delta);squared+=delta*delta;}return {maxAbsolute:max,rmse:Math.sqrt(squared/(a.length*.75))};};
  for(const [w,h] of [[80,60],[320,240]]){
   const source=fixture(w,h),t=texture(w,h,source);
   for(const stage of ['signal','surface'])for(const [name,p] of Object.entries(EFFECT_PRESETS))for(const time of [0,.137,127.19,86400]){
    $('#status').textContent=`${w} × ${h} · ${stage} · ${name} · ${time}s`;await new Promise(r=>setTimeout(r,0));
    const result=effects.render(t,w,h,time,p,stage),measurement=compare(read(result,w,h),effectReference(source,w,h,time,p,stage));cases.push({name:`${stage}/${name}/${w}x${h}/${time}s`,...measurement,pass:measurement.maxAbsolute<.00025});
    if(name==='off')cases.push({name:`${stage} zero-cost texture bypass ${w}`,pass:result===t});
   }
  }
  const large=fixture(960,720),largeTexture=texture(960,720,large),settings={...EFFECT_PRESETS.exaggerated,speed:-.4,width:.08,seed:65535};
  const surface=effects.render(largeTexture,960,720,3600.251,settings,'surface');const full=compare(read(surface,960,720),effectReference(large,960,720,3600.251,settings,'surface'));cases.push({name:'Full-size surface, narrow reverse roll, alternate seed, one hour',...full,pass:full.maxAbsolute<.00025});
  let alias=false;try{effects.render(surface,960,720,0,settings,'surface');}catch{alias=true;}cases.push({name:'Feedback texture rejected',pass:alias});
  const input=fixture(320,240),signal=texture(320,240,input),first=read(effects.render(signal,320,240,1.375,settings,'signal'),320,240);
  for(const t of [.1,.28,.91,2.44])effects.render(signal,320,240,t,settings,'signal');
  cases.push({name:'Identical time after arbitrary call history',pass:compare(first,read(effects.render(signal,320,240,1.375,settings,'signal'),320,240)).maxAbsolute===0});
  const ext=g.getExtension('EXT_disjoint_timer_query_webgl2'),cpu=[],gpu=[];
  const run=()=>{effects.render(signal,320,240,5.2,settings,'signal');effects.render(largeTexture,960,720,5.2,settings,'surface');};
  for(let k=0;k<3;k++)run();g.finish();
  for(let k=0;k<12;k++){
   const q=ext?g.createQuery():null;if(q)g.beginQuery(ext.TIME_ELAPSED_EXT,q);const start=performance.now();run();cpu.push(performance.now()-start);if(q)g.endQuery(ext.TIME_ELAPSED_EXT);g.flush();
   if(q){for(let j=0;j<120;j++){if(g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE)){if(!g.getParameter(ext.GPU_DISJOINT_EXT))gpu.push(g.getQueryParameter(q,g.QUERY_RESULT)/1e6);break;}await new Promise(r=>setTimeout(r,16));}g.deleteQuery(q);}
  }
  const error=g.getError();cases.push({name:'No WebGL errors',pass:error===g.NO_ERROR,error});effects.dispose();effects.dispose();let disposed=false;try{effects.render(signal,320,240,0,settings);}catch{disposed=true;}cases.push({name:'Dispose is idempotent and prevents reuse',pass:disposed});
  const result={created:new Date().toISOString(),model:'aster-effects-1',browser:navigator.userAgent,renderer:g.getParameter(g.RENDERER),device:(()=>{const e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):null;})(),absoluteTolerance:.00025,cases,pass:cases.every(c=>c.pass),performance:{gpuMs:stats(gpu),cpuSubmissionMs:stats(cpu),conditions:'3 warm-ups, 12 samples; 320×240 signal + 960×720 surface at exaggerated settings; excludes upload, phosphor, cabinet, readback, and browser presentation. GPU timings require non-disjoint timer queries.'},physicalCalibration:false};
  $('#report').textContent=JSON.stringify(result,null,2);$('#status').textContent=result.pass?'PASS':'FAIL';
 }catch(e){$('#status').textContent='ERROR: '+e.message;$('#report').textContent=JSON.stringify({pass:false,error:e.stack,cases},null,2);}
 finally{effects?.dispose();if(g){textures.forEach(t=>g.deleteTexture(t));g.deleteFramebuffer(framebuffer);}$('#run').disabled=false;}
};
