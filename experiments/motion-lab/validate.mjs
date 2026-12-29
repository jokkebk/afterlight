import {MotionRenderer} from './gpu.mjs';
import {historyReference,spatialReference,splitFrame,continuousReference,PROFILES} from './model.mjs';
import {metrics} from '../spatial-lab/model.mjs';
import {makeSource} from './source.mjs';
const $=id=>document.getElementById(id);
function fixture(w,h,hz,kind='motion'){
  return {width:w,height:h,hz,frame(k){
    const data=new Float32Array(w*h*4);
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const at=(y*w+x)*4;
      const drive=kind==='black'?0:kind==='pulse'?(k===1&&x===Math.floor(w/2)?1:0):kind==='steady'?.37:((x+k)%7===0? .91 : ((y+k)%5===0?.23:0));
      data[at]=drive;data[at+1]=drive*.6;data[at+2]=drive*.27;
    }
    return {width:w,height:h,timestamp:k/hz,duration:1/hz,data};
  }};
}
async function timing(renderer,source){
  const s=renderer.gpu,g=s.gl,e=s.timer;
  renderer.reset();renderer.advance(source,0,1/60,{tau:.032,broadening:1,persistence:true});
  for(let i=0;i<3;i++){renderer.reconstruct();renderer.draw(.9);}
  const rawMs=[],submissionMs=[];
  for(let i=0;i<24;i++){
    const q=e?g.createQuery():null;if(q)g.beginQuery(e.TIME_ELAPSED_EXT,q);
    const start=performance.now();renderer.reconstruct();renderer.draw(.9);submissionMs.push(performance.now()-start);
    if(q){g.endQuery(e.TIME_ELAPSED_EXT);g.flush();for(let j=0;j<120;j++){if(g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE))break;await new Promise(r=>setTimeout(r,8));}if(g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE)&&!g.getParameter(e.GPU_DISJOINT_EXT))rawMs.push(g.getQueryParameter(q,g.QUERY_RESULT)/1e6);g.deleteQuery(q);}
    await new Promise(r=>setTimeout(r,0));
  }
  const sorted=[...rawMs].sort((a,b)=>a-b);
  return {source:[s.sw,s.sh],output:[s.w,s.h],warmups:3,samples:rawMs.length,gpuMedianMs:sorted.length?sorted[Math.floor(sorted.length/2)]:null,gpuP95Ms:sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:null,rawMs,cpuSubmissionMs:submissionMs,scope:'Five cached spatial profiles, composition and final display. Excludes source generation/upload, temporal updates, readback, browser presentation and cache construction. CPU submission is not GPU execution time.'};
}
$('run').onclick=async()=>{
  $('run').disabled=true;let renderer;
  try{
    const report={model:'motion-0.1',kind:'validation',created:new Date().toISOString(),environment:{userAgent:navigator.userAgent,dpr:devicePixelRatio,screen:{width:screen.width,height:screen.height}},physicalCalibration:false,thresholds:{maxAbsolute:.001,rmse:.0001},results:[],approximation:[]};
    const cases=[
      {name:'changing RGB / 60 → 50',w:12,h:8,ow:37,oh:23,hz:60,outputHz:50,tau:.024,kind:'motion'},
      {name:'active short pulse / 75 → 144',w:17,h:11,ow:51,oh:33,hz:75,outputHz:144,tau:.002,kind:'pulse',steps:3},
      {name:'long tail / 30 → 90 / jitter',w:13,h:9,ow:39,oh:27,hz:30,outputHz:90,tau:.08,kind:'motion',jitter:true},
      {name:'black input',w:12,h:8,ow:37,oh:23,hz:60,outputHz:60,tau:.032,kind:'black'},
      {name:'fixed width / 75 → 50',w:12,h:8,ow:37,oh:23,hz:75,outputHz:50,tau:.016,kind:'steady',broadening:0},
      {name:'held input / no persistence',w:12,h:8,ow:48,oh:32,hz:60,outputHz:50,tau:.032,kind:'motion',persistence:false}
    ];
    for(const c of cases){
      $('status').textContent='Checking '+c.name+'…';await new Promise(r=>requestAnimationFrame(r));
      renderer=new MotionRenderer($('screen'),c.w,c.h,c.ow,c.oh);report.environment.webgl=renderer.gpu.info;
      const source=fixture(c.w,c.h,c.hz,c.kind),p={tau:c.tau,broadening:c.broadening??1,persistence:c.persistence??true};let a=0,b=0;
      for(let i=0;i<(c.steps??18);i++){a=b;b=a+1/(c.jitter?(i%2?144:50):c.outputHz);renderer.advance(source,a,b,p);}
      const bands=p.persistence?historyReference(source,a,b,p):splitFrame(source.frame(Math.floor((b-1e-10)*c.hz)).data,p.broadening);
      const actualBands=renderer.readBands(),bandMetrics=bands.map((band,n)=>metrics(band,actualBands[n]));
      renderer.reconstruct();renderer.draw(.9);
      const spatial=metrics(spatialReference(bands,c.ow,c.oh,c.w,c.h),renderer.read());
      const all=[...bandMetrics,spatial];report.results.push({name:c.name,params:c,interval:[a,b],bandMetrics,spatial,pass:all.every(m=>m.maxAbsolute<.001&&m.rmse<.0001)});
      if(c.name.startsWith('changing')){
        const frame=source.frame(2);const direct=continuousReference(frame.data,c.ow,c.oh,c.w,c.h,1),bank=spatialReference(splitFrame(frame.data,1),c.ow,c.oh,c.w,c.h);
        report.approximation.push({name:'five-profile mixture versus continuous per-cell Gaussian',fixture:'mixed RGB drive .23 / .91',metrics:metrics(direct,bank),interpretation:'Model approximation error, separate from GPU implementation agreement.'});
      }
      renderer.dispose();renderer=null;
    }
    $('status').textContent='Measuring cached profile reconstruction…';
    renderer=new MotionRenderer($('screen'),192,120,768,480);report.timing=await timing(renderer,makeSource());
    report.profileCount=PROFILES;report.pass=report.results.every(r=>r.pass);
    $('report').textContent=JSON.stringify(report,null,2);
    const response=await fetch('/api/results',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report)});if(!response.ok)throw Error('Could not save validation results.');const saved=await response.json();
    $('status').textContent=(report.pass?'All six GPU comparisons passed. ':'GPU discrepancies found. ')+ 'Saved '+saved.path;
  }catch(error){$('status').textContent='Validation failed: '+error.message;}
  finally{renderer?.dispose();$('run').disabled=false;}
};
