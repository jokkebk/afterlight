import assert from 'node:assert/strict';

// Compare the beam and the extra light from bloom on the *final* image.
// The intermediate blur alone cannot catch a halo projected onto the wrong
// part of the glass. Use a dim, isolated patch so neither pass saturates.
async function bloomRegistration(manual){
  const {CabinetRenderer}=await import('../../lib/crt/cabinets/gpu.mjs');
  const {optics}=await import('./optics.mjs');
  const {framing}=await import('./camera.mjs');
  const {video}=await import('./video.mjs');
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(manual){
    const extension=gl.getExtension.bind(gl);
    gl.getExtension=id=>id==='OES_texture_float_linear'?null:extension(id);
  }
  const r=new CabinetRenderer(canvas,640,200,{compact:true,optics});
  const texture=gl.createTexture(),w=960,h=720;
  const decode=Float64Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4);
  const results=[];
  try{
    for(const [id,mode,at,zoom,flat=false] of [
      ['ibm-5153','1',.2,1],['ibm-5153','1',.8,2],['ibm-5153','1',0,1],
      ['ibm-5153','vga',.2,1],['ibm-5153','1',.8,1,true],['ibm-5153','1280x800',.8,1],
      ['dec-vt100','2',.2,1],['mac-128k','1',.8,1],['adm-3a','1',.2,1],
      ['aster-73','1',.8,1],['commodore-1702','1',.2,1],['terminal-74','1',.8,1]
    ]){
      await r.load(id);
      canvas.width=w;canvas.height=h;
      const v=video(id,mode);
      const data=new Uint8Array(v.width*v.height*4);
      // Touch the left edge in one case to catch clamped streaks across the margin.
      const x=at?Math.round(v.width*at):6,y=at?Math.round(v.height*at):v.height/2;
      for(let j=y-3;j<y+3;j++)data.fill(64,4*(j*v.width+x-6),4*(j*v.width+x+6));
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,v.width,v.height,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      const {cx,cy,dx,dy}=framing(r.asset.manifest);
      const origin=zoom===1?-.5:(at-.5)*v.span-.5/zoom;
      const crop=flat?[0,0,1,1]:[cx+dx*origin,cy+dy*origin,dx/zoom,dy/zoom];
      const p={video:v,flat,crop,power:true,room:0,bounce:0,glass:0,radius:8.4};
      r.finish(p,texture);
      function read(bloom){
        r.draw({...p,bloom});
        const pixels=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Bloom readback failed');
        return pixels;
      }
      const beam=read(0),glow=read(.36);
      function centre(image,base){
        let sum=0,sx=0,sy=0;
        for(let i=0;i<image.length;i+=4){
          const light=decode[image[i]]-(base?decode[base[i]]:0);
          sum+=light;sx+=light*(i/4%w);sy+=light*Math.floor(i/4/w);
        }
        return [sx/sum,sy/sum];
      }
      const [a,b]=centre(beam),[u,t]=centre(glow,beam);
      results.push({id,mode,at,flat,zoom,manual,offset:Math.hypot(u-a,t-b)});
    }
    return results;
  }finally{gl.deleteTexture(texture);r.dispose();}
}

// Render a fixed input, without a font or raster transfer between contexts.
async function matrix(){
  const {CabinetRenderer}=await import('../../lib/crt/cabinets/gpu.mjs');
  const {TerminalBeam}=await import('./beam.mjs');
  const {picture,defaults,colors,stops}=await import('./signal.mjs');
  const w=960,h=720;
  const image=document.createElement('canvas'),ctx=image.getContext('2d',{alpha:false});
  image.width=w;image.height=h;
  ctx.fillStyle='#030805';ctx.fillRect(0,0,w,h);
  ctx.font='bold 17px Menlo';
  for(let i=0;i<30;i++){
    ctx.fillStyle=['#ffffff','#33ffaa','#ffc254','#8855ff'][i%4];
    ctx.fillText('Afterlight / sample + -- ♯ 48 αä abcdefghijklmnopqrstuv 0123456789',62,64+i*20);
  }
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  function delta(a,b){
    let max=0,sum=0;
    for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++){
      const d=Math.abs(a[i+k]-b[i+k]);max=Math.max(max,d);sum+=d*d;
    }
    return {max,rms:Math.sqrt(sum/(a.length*.75))};
  }
  const reference=[],quality=[];
  let cases=0;
  for(const compact of [false,true]){
    const canvas=document.createElement('canvas'),r=new CabinetRenderer(canvas,w,h,{transparent:true,compact});
    const g=r.gpu.gl,beam=compact?new TerminalBeam(r):null;
    const t=g.createTexture();
    function upload(source){
      g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,t);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,source);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);
    }
    function render(p,time=1,rows=null,expired=false,changed=true){
      if(beam)beam.render(t,p,time,rows,expired,changed);
      else r.renderEncoded(t,p);
      r.draw(p);
    }
    function pixels(full=false){
      const a=full?canvas.width:288,b=full?canvas.height:144;
      const out=new Uint8Array(a*b*4);
      g.readPixels((canvas.width-a)>>1,(canvas.height-b)>>1,a,b,g.RGBA,g.UNSIGNED_BYTE,out);
      check(g.getError()===g.NO_ERROR,'WebGL error');
      return out;
    }
    function signature(){
      let hash=0;
      for(const value of pixels())hash=Math.imul(hash^value,16777619);
      return hash;
    }
    upload(image);
    for(const id of ['adm-3a','dec-vt100','mac-128k','terminal-74','ibm-5153','aster-73','commodore-1702']){
      await r.load(id);
      for(const display of colors){
        const label=id+'/'+display;
        render(picture(display,defaults));
        if(!compact){reference.push(pixels(true));continue;}
        const {max,rms}=delta(reference.shift(),pixels(true));
        quality.push({label,max,rms});
        check(max<=5&&rms<.35,label+' clean mismatch '+JSON.stringify({max,rms}));
        const clean=signature(),seen=new Set();
        for(const {id:stop} of stops){
          const p=Object.freeze(picture(display,{stop,amount:78}));
          render(p);
          const hash=signature();
          check(!seen.has(hash),label+' duplicate '+stop);
          seen.add(hash);
          if(stop==='clean')check(hash===clean,label+' changed clean');
          // Put the moving front through the centre sample.
          render(p,p.sweep?p.period*.38:1.3);
          check((signature()!==hash)===['drift','snow','roll','worn'].includes(stop),label+' clock '+stop);
          render(picture(display,{stop,amount:100}));
          check((signature()===clean)===(stop==='clean'),label+' maximum '+stop);
          render(picture(display,{stop,amount:0}));
          check(signature()===clean,label+' zero '+stop);
          cases++;
        }
        // A combined signal exercises every pass including temporal history.
        const custom={base:'grille',amount:78,edits:{
          grain:27,snowHz:4,trail:55,echo:64,bloom:42,sweep:60,pull:44,magnet:32
        }};
        const combined=picture(display,{stop:'custom',custom});
        render(combined);
        const mixed=signature();
        check(!seen.has(mixed),label+' custom must combine the selected effects');
        render(combined,1.3,null,false,false);
        check(signature()!==mixed,label+' custom motion');
        render(picture(display,{stop:'custom',custom:{...custom,amount:0}}));
        check(signature()===clean,label+' custom zero');
        cases++;
      }
    }
    if(compact){
      // A scissored edit must give the same entire frame, including light
      // bounced onto the bezel, as a fresh beam over the updated source.
      for(const stop of ['clean','bloom','echo','grille','raster']){
        const p=Object.freeze(picture('clean',{stop,amount:100}));
        render(p);
        const old=ctx.getImageData(0,346,w,18);
        ctx.fillStyle='#f0f9ff';ctx.fillRect(0,346,w,18);upload(image);
        render(p,1,[346,364]);
        const partial=pixels(true);
        render(p);
        check(delta(partial,pixels(true)).max===0,'partial '+stop);
        ctx.putImageData(old,0,346);upload(image);
      }
      const p=picture('green',{stop:'trail',amount:100});
      render(p);
      ctx.fillStyle='black';ctx.fillRect(0,0,w,h);upload(image);
      render(p,1.05);const early=pixels();
      render(p,1.25,null,false,false);const late=pixels();
      render(p,3,null,true,false);const dark=pixels();
      render({...p},4);
      check(delta(dark,pixels()).max===0,'residual trace');
      check(delta(early,dark).rms>delta(late,dark).rms&&delta(late,dark).rms>1,'trace decay');
      // Check sweep positions in the actual linear-light target. This
      // must work with a totally black source in every phosphor colour.
      function read(target,x,y,width,height){
        const data=new Float32Array(width*height*4);
        g.bindFramebuffer(g.FRAMEBUFFER,target.f);
        g.readPixels(x,y,width,height,g.RGBA,g.FLOAT,data);
        check(g.getError()===g.NO_ERROR,'Float readback');
        return data;
      }
      for(const display of colors){
        const roll=picture(display,{stop:'roll',amount:78});
        for(const t of [0,.38,.84,.91,1]){
          render(roll,t*roll.period,null,false,t===0);
          const column=read(beam.swept,w/2,0,1,h);
          let peak=0,row=-1;
          for(let y=0;y<h;y++){
            const light=Math.max(column[y*4],column[y*4+1],column[y*4+2]);
            if(light>peak){peak=light;row=y;}
          }
          check(peak>.025&&Math.abs(row-h*((.12+t)%1))<2,display+' sweep at '+t);
        }
      }
      // A single lit tile used to light only every second halo texel.
      ctx.fillStyle='white';ctx.fillRect(480,360,4,4);upload(image);
      render(picture('clean',{stop:'bloom',amount:100}));
      const halo=read(r.halo,120,90,7,7);
      for(let y=0;y<7;y++)for(let x=0;x<7;x++){
        const i=4*(7*y+x);
        check(halo[i]>0&&(!x||halo[i]<halo[i-4])&&(!y||halo[i]<halo[i-28]),'uneven halo');
      }
      // Isolated bright line. The echo stays close and decays before
      // the next glyph instead of resurfacing nine pixels later.
      ctx.fillRect(240,0,1,h);upload(image);
      render(picture('clean',{stop:'echo',amount:100}));
      const line=read(r.gpu.output,240,300,12,1);
      check(line[0]>.65&&line[12]>.02&&line[12]<.07&&line[36]<.001,'echo distance or power');
      const clean=picture('clean',defaults);
      render(clean);
      const original=pixels(true);
      beam.render(t,clean,1,null,false,false,.12);r.draw(clean);
      check(delta(original,pixels(true)).max>45,'no magnetic pulse');
      render(clean,3,null,false,false);
      check(delta(original,pixels(true)).max===0,'lingering pulse');
    }
    beam?.dispose();r.dispose();g.deleteTexture(t);
  }
  return {cases,max:Math.max(...quality.map(q=>q.max)),rms:Math.max(...quality.map(q=>q.rms))};
}

// Reconstruct the RGBA source texture from the actual uploads. Its contents
// must match a full raster even while the beam has an independent clock.
async function textDamage(){
  const {term,crt}=await import('./terminal.mjs');
  const {video}=await import('./video.mjs');
  const {Frame}=await import('./frame.mjs');
  const ref=new Frame(video('terminal-74'),null,term.options.theme);
  const bytes=new Uint8Array(ref.bytes.length),heights=[];
  const gl=document.querySelector('#screen').getContext('webgl2'),upload=gl.texSubImage2D;
  gl.texSubImage2D=function(...args){
    const [,,,y,w,h,,,pixels,offset]=args;
    if(w===ref.v.width&&pixels instanceof Uint8Array){
      bytes.set(pixels.subarray(offset,offset+w*h*4),y*w*4);
      heights.push(h);
    }
    return upload.apply(this,args);
  };
  const frame=()=>new Promise(requestAnimationFrame);
  const write=async text=>{await new Promise(r=>term.write(text,r));await frame();};
  const check=label=>{
    ref.update(term);
    if(bytes.some((b,i)=>b!==ref.bytes[i]))throw Error('Stale source after '+label);
  };
  const visibility=hidden=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
    document.dispatchEvent(new Event('visibilitychange'));
  };
  try{
    window.dispatchEvent(new Event('focus'));
    await write('\x1b[?1049h\x1b[2J\x1b[12;1H');await frame();
    for(const stop of ['trail','worn']){
      crt.tune.apply({color:'clean',choice:{stop,amount:78,motion:true}});
      await frame();await frame();
      heights.length=0;
      await write(stop);await frame();
      check(stop);
      if(heights.length!==1||heights[0]!==ref.y[12]-ref.y[11])throw Error(stop+' upload heights '+heights);
    }
    window.dispatchEvent(new Event('blur'));
    await frame();await frame();
    const start=performance.now(),before=crt.draws;
    for(let i=0;i<20;i++)await write('\x1b['+(i%2?3:21)+';5H'+i);
    const limit=Math.ceil((performance.now()-start)/125)+1;
    await new Promise(r=>setTimeout(r,200));
    check('background changes on several rows');
    if(crt.draws-before>limit)throw Error('Too many background draws');
    visibility(true);
    const hidden=crt.draws;
    await write('\x1b[1;1Hhidden');await frame();
    if(crt.draws!==hidden)throw Error('Hidden CRT updated');
    visibility(false);
    await frame();await frame();
    check('reveal without focus');
    const visible=crt.draws;
    await new Promise(r=>setTimeout(r,250));
    if(crt.draws!==visible)throw Error('Reveal restarted background animation');
  }finally{
    gl.texSubImage2D=upload;
    delete document.hidden;
    window.dispatchEvent(new Event('focus'));
    await write('\x1b[?1049l');
  }
}

export async function pictureChecks(page){
  const offsets=[];
  for(const manual of [false,true])offsets.push(...await page.evaluate(bloomRegistration,manual));
  for(const sample of offsets)assert.ok(sample.offset<1,JSON.stringify(sample));
  console.log('Bloom registration',offsets.length,'cases, max offset',Math.max(...offsets.map(s=>s.offset)));
  const result=await page.evaluate(matrix);
  assert.equal(result.cases,385);
  console.log('Picture checks',result);
  await page.emulateMedia({reducedMotion:'no-preference'});
  const snapshot=()=>page.evaluate(async()=>(await import('./terminal.mjs')).crt.tune.snapshot());
  const selected=async()=>(await snapshot()).choice.stop;
  const dial=page.locator('#dials button').first();
  const pick=(stop,patch={})=>page.evaluate(async({stop,patch})=>{
    const {crt}=await import('./terminal.mjs');
    crt.tune.apply({color:'clean',choice:{stop,amount:78,motion:true,...patch}});
  },{stop,patch});
  assert.equal(await selected(),'clean');
  // Exercise actual xterm → canvas uploads at both margins and in the middle.
  // Compare each incremental edit against a forced full upload of the same text.
  const updates=await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    const g=document.querySelector('#screen').getContext('webgl2');
    const pixels=()=>{
      const data=new Uint8Array(g.canvas.width*g.canvas.height*4);
      g.readPixels(0,0,g.canvas.width,g.canvas.height,g.RGBA,g.UNSIGNED_BYTE,data);
      return data;
    };
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const write=async text=>{
      await new Promise(resolve=>term.write(text,resolve));
      await frame();await frame();
    };
    await write('\x1b[?1049h');
    const results=[];
    for(const row of [1,12,term.rows]){
      await write('\x1b['+row+';1H');
      const old=pixels();
      await write('Image test / äöÅ ' + '█'.repeat(32));
      const next=pixels();
      window.dispatchEvent(new Event('focus'));
      await frame();await frame();
      const full=pixels();
      results.push({changed:old.some((v,i)=>v!==next[i]),equal:next.every((v,i)=>v===full[i]),error:g.getError()});
    }
    await write('\x1b[?1049l');
    return results;
  });
  for(const row of updates)assert.deepEqual(row,{changed:true,equal:true,error:0});
  for(const [model,targets] of [['adm-3a',1],['dec-vt100',1],['mac-128k',1],['ibm-5153',3],['aster-73',5],['commodore-1702',1],['terminal-74',1]]){
    await page.selectOption('#monitor',model);
    await page.waitForFunction(id=>document.body.dataset.front===id,model);
    const [color,stop,amount]=await page.evaluate(async id=>(await import('./signal.mjs')).machines[id],model);
    assert.equal(await selected(),stop,model);
    assert.deepEqual(await snapshot(),{color,choice:{stop,amount,motion:true}},model);
    const buttons=page.locator('#dials button');
    assert.equal(await buttons.count(),targets);
    assert.ok(await buttons.evaluateAll(list=>list.every(b=>{
      const r=b.getBoundingClientRect();
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b;
    })));
    if(model==='adm-3a'){
      const hit=await buttons.first().boundingBox();
      const last=await page.locator('#keyboard [data-key="]"]').boundingBox();
      assert.ok(Math.abs(hit.x+hit.width/2-last.x-last.width/2)<last.width/2&&
        hit.y+hit.height/2<last.y&&last.y-hit.y<last.height*3,'dial over right bracket');
    }
    if(model==='commodore-1702'){
      assert.equal(await page.evaluate(async()=>(await import('./terminal.mjs')).term.options.theme.background),'#292582');
    }
    if(model==='mac-128k'){
      const style=()=>page.evaluate(async()=>{
        const {term}=await import('./terminal.mjs');
        return [term.options.fontFamily.split(',')[0],term.options.theme.background];
      });
      // The glass is larger than the lit picture. Probe through the same
      // physical camera at four points just inside and outside the scan.
      const probe=await page.evaluate(async()=>{
        const {term}=await import('./terminal.mjs');
        const {project}=await import('../../lib/crt/cabinets/model.mjs');
        const {tube:t,camera:c}=await (await fetch('../../lib/crt/cabinets/assets/mac-128k/manifest.json')).json();
        const canvas=document.querySelector('#screen'),gl=canvas.getContext('webgl2');
        const sample=(x,y)=>{
          const z=t.center[2]+Math.sqrt(t.radius*t.radius-x*x-y*y)-t.radius;
          const [u,v]=project([x+t.center[0],y+t.center[1],z],c);
          const pixel=new Uint8Array(4);
          gl.readPixels(Math.floor(u*canvas.width),canvas.height-1-Math.floor(v*canvas.height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          return pixel[1];
        };
        const frame=()=>new Promise(r=>requestAnimationFrame(r));
        await new Promise(done=>term.write('\x1b[?1049h\x1b[2J',done));
        await frame();await frame();
        const lit=[],unlit=[];
        for(const s of [-1,1]){
          lit.push(sample(s*86,0),sample(0,s*57));
          unlit.push(sample(s*92,0),sample(0,s*64));
        }
        await new Promise(done=>term.write('\x1b[?1049l',done));
        return {lit,unlit};
      });
      assert.ok(Math.max(...probe.unlit)<95&&Math.min(...probe.lit)>152,JSON.stringify(probe));
      const mac=await style();
      assert.equal(mac[1],'#c4c4c1');
      await page.click('#clean');
      assert.deepEqual(await style(),['Menlo','#030805']);
      await page.click('#desk');
      assert.deepEqual(await style(),mac);
    }
    if(model==='aster-73'){
      for(const [i,id] of ['raster','snow','roll','drift'].entries()){
        await buttons.nth(i).click();
        assert.equal(await selected(),id);
        await buttons.nth(i).click();
        assert.equal(await selected(),'clean');
      }
    }
    if(model==='ibm-5153'){
      await buttons.nth(1).click();
      assert.equal((await snapshot()).choice.amount,42);
      await buttons.nth(1).click({modifiers:['Shift']});
      await buttons.nth(2).click();
      assert.equal((await snapshot()).color,'green');
      await buttons.nth(2).click({modifiers:['Shift']});
      await buttons.first().click();
      assert.equal(await selected(),'bloom');
      await page.click('#explore');
      await page.locator('.tile').nth(1).click();
      await page.click('#ex-apply');
      assert.equal(await selected(),'grille');
    }
  }
  // Pictures follow the cabinet. A bezel dial follows the shared gallery.
  for(const [id,color] of [['dec-vt100','amber'],['mac-128k','paper'],['dec-vt100','amber'],['terminal-74','clean']]){
    await page.selectOption('#monitor',id);
    await page.waitForFunction(id=>document.body.dataset.front===id,id);
    if(id==='dec-vt100'&&!await page.evaluate(()=>localStorage.getItem('afterlight.tuning.v1.dec-vt100'))){
      await page.click('#explore');await page.click('#ex-colors [data-color=amber]');await page.click('#ex-apply');
    }
    assert.equal((await snapshot()).color,color,id);
  }
  const pos=await dial.boundingBox();
  await dial.hover();
  await page.mouse.down();
  await page.mouse.move(pos.x+pos.width/2+34,pos.y+pos.height/2);
  await page.mouse.up();
  assert.equal(await selected(),'raster');
  await pick('clean');
  await dial.click();assert.equal(await selected(),'bloom');
  await dial.click({modifiers:['Shift']});assert.equal(await selected(),'clean');
  await page.locator('#explore').dispatchEvent('wheel',{deltaY:-10});
  assert.equal(await selected(),'worn');
  // Keep the actual xterm text selectable while the rendered glyphs change.
  await page.evaluate(async()=>{
    const {term}=await import('./terminal.mjs');
    const toggle=document.querySelector('#graphics'),canvas=document.querySelector('#screen');
    const gl=canvas.getContext('webgl2'),original=gl.texSubImage2D;
    const frame=()=>new Promise(requestAnimationFrame);
    const write=s=>new Promise(r=>term.write(s,r));
    let bytes;
    const {cols,rows}=term;
    const line='╭───┬──╮ █▓▒░  äö';
    gl.texSubImage2D=function(...args){
      const [,,,,w,h,,,pixels]=args;
      if(w===800&&h===264&&pixels instanceof Uint8Array)bytes=pixels.slice();
      return original.apply(this,args);
    };
    try{
      if(!toggle.checked)throw Error('Missing default line graphics');
      await write('\x1b[?1049h\x1b[2J\x1b[H'+line+'\r\n│   │  │\r\n╰───┴──╯');
      await frame();await frame();
      term.select(0,0,line.length);
      await frame();await frame();
      if(term.getSelection()!==line)throw Error('Changed Unicode selection');
      term.clearSelection();await frame();await frame();
      const change=async()=>{
        bytes=null;toggle.click();await frame();await frame();
        if(!bytes||term.cols!==cols||term.rows!==rows)throw Error('Expected repaint without resize');
        return bytes;
      };
      const fallback=await change(),connected=await change();
      if(!fallback.some((b,i)=>b!==connected[i]))throw Error('No change in rendered lines');
      const repeat=await change();
      if(!fallback.every((b,i)=>b===repeat[i]))throw Error('Font fallback not restored');
      await change();
      if(term.buffer.active.getLine(0).translateToString(true)!==line)throw Error('Buffer changed');
    }finally{
      gl.texSubImage2D=original;
      if(!toggle.checked)toggle.click();
      await write('\x1b[?1049l');
    }
  });
  console.log('Line graphics, fallback, selection and unchanged terminal geometry passed');
  await page.evaluate(textDamage);
  console.log('Animated row uploads, background output and visibility passed');
  await pick('snow');
  await page.evaluate(()=>{
    const gl=document.querySelector('#screen').getContext('webgl2');
    const draws=gl.drawArrays,upload=gl.texSubImage2D;
    window.renders={draws:0,uploads:0,restore(){gl.drawArrays=draws;gl.texSubImage2D=upload;}};
    gl.drawArrays=function(...args){window.renders.draws++;return draws.apply(this,args);};
    gl.texSubImage2D=function(...args){window.renders.uploads++;return upload.apply(this,args);};
    window.dispatchEvent(new Event('focus'));
  });
  async function checkMotion(expected,label){
    await page.waitForTimeout(170);
    const [draws,uploads]=await page.evaluate(async()=>{
      const r=window.renders;
      r.draws=r.uploads=0;
      await new Promise(resolve=>setTimeout(resolve,350));
      return [r.draws,r.uploads];
    });
    assert.equal(draws>0,expected,label+' ('+draws+' draws)');
    assert.equal(uploads,0,label+' must reuse the uploaded text');
  }
  await checkMotion(true,'snow');
  await pick('snow',{snowHz:0});
  await checkMotion(false,'frozen snow');
  await pick('snow',{snowHz:50});
  await checkMotion(true,'fast snow');
  await pick('snow',{snowHz:8});
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await checkMotion(false,'inactive');
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await checkMotion(true,'reactivated');
  await page.emulateMedia({reducedMotion:'reduce'});
  await checkMotion(false,'reduced motion');
  await page.click('#explore');await page.click('#ex-edit-theme');
  assert.ok(await page.locator('#ex-motion').isDisabled());
  assert.ok(await page.locator('#ex-pulse').isDisabled());
  await page.click('#ex-cancel');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await pick('roll',{motion:false});
  await checkMotion(false,'paused');
  await pick('roll');
  await checkMotion(true,'roll');
  const mix=edits=>pick('custom',{custom:{base:'clean',amount:82,edits}});
  await mix({trail:10,sweep:65});
  await page.waitForTimeout(500);
  await checkMotion(true,'running sweep after trace expiry');
  await mix({grain:0,sweep:0});
  await checkMotion(false,'custom without moving effects');
  await mix({magnet:70});
  await checkMotion(false,'waiting for the next magnetic pulse');
  await page.click('#clean');
  await checkMotion(false,'plain');
  await page.click('#desk');
  await pick('trail');
  await page.evaluate(async()=>{const {term}=await import('./terminal.mjs');term.refresh(0,term.rows-1);});
  await checkMotion(true,'trail');
  await page.waitForTimeout(1500);
  await checkMotion(false,'expired trail');
  await pick('clean');
  await checkMotion(false,'static');
  await page.evaluate(()=>{window.renders.restore();delete window.renders;});
}
