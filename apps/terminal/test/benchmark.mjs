// Optional Electron microbenchmark. Instrument only the cabinet WebGL context.
// Exercise the same upload → last draw interval in both versions of the app.
export async function benchmark(page){
  const result=await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    const g=document.querySelector('#screen').getContext('webgl2');
    const ext=g.getExtension('EXT_disjoint_timer_query_webgl2');
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const write=text=>new Promise(resolve=>term.write(text,resolve));
    const {stops}=await import('./signal.mjs');
    const {crt}=await import('./terminal.mjs');
    const original=crt.tune.snapshot();
    const saved={},summary=[];
    let sample,armed,query;
    function wrap(key,fn){
      saved[key]=g[key];
      const prev=g[key].bind(g);
      g[key]=(...args)=>{fn(...args);return prev(...args);};
    }
    wrap('texSubImage2D',()=>{
      if(!armed||sample)return;
      sample={draws:0,locations:0,start:performance.now()};
      if(ext){
        query=g.createQuery();
        g.beginQuery(ext.TIME_ELAPSED_EXT,query);
      }
    });
    wrap('getUniformLocation',()=>{if(sample)sample.locations++;});
    wrap('drawArrays',()=>{if(sample)sample.draws++;});
    const listener=term.onRender(({start,end})=>{
      if(!sample)return;
      if(ext)g.endQuery(ext.TIME_ELAPSED_EXT);
      armed({...sample,query,js:performance.now()-sample.start,rows:end-start+1});
      armed=sample=null;
    });
    const percentile=(xs,p)=>xs.length?+xs.sort((a,b)=>a-b)[Math.ceil(p*xs.length)-1].toFixed(3):null;
    const median=xs=>percentile(xs,.5);
    async function run(stop,full){
      const samples=[];
      for(let i=0;i<24;i++){
        const done=new Promise(resolve=>{armed=resolve;});
        const line='Afterlight    '+String(i).padStart(2,'0')+'    ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        await write(full?'\x1b[2J\x1b[H'+Array(term.rows).fill(line).join('\r\n'):'\x1b[12;12H'+String.fromCharCode(65+i));
        await frame();await frame();
        if(armed)throw Error('Missing terminal redraw');
        samples.push(await done);
      }
      const warm=samples.slice(4),gpu=[];
      if(ext){
        for(let i=0;i<12&&!g.getQueryParameter(samples.at(-1).query,g.QUERY_RESULT_AVAILABLE);i++)await frame();
        const valid=!g.getParameter(ext.GPU_DISJOINT_EXT);
        for(const row of samples){
          if(valid&&warm.includes(row)&&g.getQueryParameter(row.query,g.QUERY_RESULT_AVAILABLE))
            gpu.push(g.getQueryParameter(row.query,g.QUERY_RESULT)/1e6);
          g.deleteQuery(row.query);
        }
      }
      const js=warm.map(s=>s.js);
      summary.push({stop,rows:median(warm.map(s=>s.rows)),draws:median(warm.map(s=>s.draws)),
        locations:median(warm.map(s=>s.locations)),samples:warm.length,jsMs:median(js),jsP95:percentile(js,.95),
        gpuSamples:gpu.length,gpuMs:median(gpu),gpuP95:percentile(gpu,.95)});
    }
    try{
      await write('\x1b[?1049h');
      await frame();await frame();
      for(const {id} of stops){
        crt.tune.apply({color:'clean',choice:{stop:id,amount:78,motion:true}});
        await frame();await frame();
        if(id==='clean')await run(id,false);
        await run(id,true);
      }
    }finally{
      listener.dispose();
      Object.assign(g,saved);
      crt.tune.apply(original);
      await write('\x1b[?1049l');
      await frame();await frame();
      term.focus();
    }
    return summary;
  });
  console.table(result);
  return result;
}

// Sum CPU time charged to the Electron app, including its GPU helper process.
// The clock here is wall time. It does not include the shell's own CPU use.
export async function cpuLoad(page,app){
  const read=()=>app.evaluate(({app})=>({
    now:performance.now(),
    used:app.getAppMetrics().reduce((s,m)=>s+m.cpu.cumulativeCPUUsage,0)
  }));
  const cases=['idle','typing'];
  const original=await page.evaluate(async()=>(await import('./terminal.mjs')).crt.tune.snapshot());
  cases.push('worn','paused');
  const results=[];
  for(const name of cases){
    await page.evaluate(async name=>{
      const {term}=await import('./terminal.mjs');
      if(name==='typing')term.write('\x1b[?1049h');
      if(name==='worn'||name==='paused'){
        const {crt}=await import('./terminal.mjs');
        crt.tune.apply({color:'clean',choice:{stop:'worn',motion:name==='worn',amount:78}});
      }
    },name);
    await page.waitForTimeout(500);
    const start=await read();
    const writes=await page.evaluate(async name=>{
      const {term}=await import('./terminal.mjs');
      let n=0;
      const timer=name==='typing'&&setInterval(()=>term.write('\x1b[12;12H'+String(++n)),50);
      await new Promise(resolve=>setTimeout(resolve,2000));
      clearInterval(timer);
      return n;
    },name);
    const end=await read();
    const elapsed=end.now-start.now,ms=1000*(end.used-start.used);
    results.push({name,writes,elapsedMs:Math.round(elapsed),cpuMs:Math.round(ms),oneCorePercent:+(100*ms/elapsed).toFixed(2)});
    if(name==='typing')await page.evaluate(async()=>{(await import('./terminal.mjs')).term.write('\x1b[?1049l');});
  }
  await page.evaluate(async original=>(await import('./terminal.mjs')).crt.tune.apply(original),original);
  console.table(results);
  return results;
}
