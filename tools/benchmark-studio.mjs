// Pass one or more local server roots. Warm wall time includes a blocking pixel read.
// GPU timer queries sample submission batches separately, when available.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'../.build/node_modules/playwright/index.mjs');
if(!process.argv[2])throw Error('Provide at least one local server root');
const browser=await chromium.launch({args:['--use-angle=metal']});
try {
  for(const root of process.argv.slice(2)){
    const page=await browser.newPage({viewport:{width:1440,height:940}});
    page.on('pageerror',console.error);
    await page.goto(root+'/experiments/cabinet-lab/');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('output'));
    const result=await page.evaluate(async()=>{
      const {CabinetRenderer}=await import('./gpu.mjs');
      const {SignalGPU}=await import('../signal-lab/gpu.mjs');
      const {transform}=await import('../color-lab/model.mjs');
      const r=new CabinetRenderer(document.createElement('canvas')), g=r.gpu.gl;
      const signal=new SignalGPU(r.gpu), debug=g.getExtension('WEBGL_debug_renderer_info');
      await r.load('commodore-1702');
      const p={display:'rgb',spread:.65,drive:.85,room:.65,bounce:1,glass:.3,power:true};
      const bytes=Uint8ClampedArray.from({length:320*200*4},(_,i)=>i%4===3?255:(i*17+(i>>10))%256);
      const pixel=new Uint8Array(4), times={};
      const read=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);
      const scene=document.querySelector('#scene'),position=document.querySelector('#time');
      const live=document.querySelector('#screen').getContext('webgl2');
      let step=0;
      const orbit=()=>{
        position.value=++step/10;
        position.dispatchEvent(new Event('input'));
        live.readPixels(0,0,1,1,live.RGBA,live.UNSIGNED_BYTE,pixel);
        if(live.getError()||!document.querySelector('#error').hidden)throw Error('Live frame failed');
      };
      scene.value='orbit';scene.dispatchEvent(new Event('change'));
      const beam=()=>r.renderEncoded(signal.source,p);
      const full=(params=p)=>{
        bytes[0]=(bytes[0]+1)%256;
        signal.upload(transform(bytes,320,200,'rgb',.4).bytes);
        r.renderEncoded(signal.render({path:'rgb'}),params);
        r.draw(params);
      };
      full();read();
      for(const [key,run] of Object.entries({
        orbit,palOrbit:orbit,
        rgb:()=>transform(bytes,320,200,'rgb',.4),
        beam:()=>{beam();g.bindFramebuffer(g.FRAMEBUFFER,r.means.f);g.readPixels(0,0,1,1,g.RGBA,g.FLOAT,new Float32Array(4));},
        cabinet:()=>{r.draw(p);read();},
        frame:()=>{full();read();},
        ...(r.bloomTexture?{enhanced:()=>{full({...p,bloom:.18,convergence:.3,wear:.36,falloff:.35,indicators:true,effects:{texture:.12,grain:0,weave:0,band:0}});read();}}:{})
      })){
        if(key==='palOrbit'){
          step=0;
          for(const [id,value] of [['mode','c64'],['signal-path','pal']]){
            const el=document.getElementById(id);
            el.value=value;el.dispatchEvent(new Event('change'));
          }
        }
        const samples=[];
        for(let i=-4;i<17;i++){
          const t=performance.now();run();
          if(i>=0)samples.push(performance.now()-t);
          if(g.getError())throw Error('WebGL error in '+key);
        }
        samples.sort((a,b)=>a-b);
        times[key]=[samples[8],samples[15]].map(x=>+x.toFixed(2));
      }
      const ext=r.gpu.timer;
      if(ext){
        for(const [key,run] of Object.entries({beam,frame:()=>{beam();r.draw(p);}})){
          const samples=[];
          for(let i=-3;i<15;i++){
            const q=g.createQuery();g.beginQuery(ext.TIME_ELAPSED_EXT,q);
            run();g.endQuery(ext.TIME_ELAPSED_EXT);g.flush();
            for(let j=0;j<150&&!g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE);j++)await new Promise(r=>setTimeout(r,4));
            if(i>=0&&g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE)&&!g.getParameter(ext.GPU_DISJOINT_EXT))
              samples.push(g.getQueryParameter(q,g.QUERY_RESULT)/1e6);
            g.deleteQuery(q);
          }
          samples.sort((a,b)=>a-b);
          if(samples.length===15)times[key+'GPU']=[samples[7],samples[13]].map(x=>+x.toFixed(3));
        }
      }
      signal.dispose();r.dispose();
      return {device:debug&&g.getParameter(debug.UNMASKED_RENDERER_WEBGL),msMedianAndP90:times};
    });
    console.log(root,browser.version(),JSON.stringify(result));await page.close();
  }
} finally {await browser.close();}
