import {fontFamily,directFont} from '../../lib/crt/cabinets/fonts/index.mjs';
import {tuning} from './tuning.mjs';
import {pulseDelay} from './beam.mjs';
import {machinePicture,cadence} from './signal.mjs';
import {WebglAddon} from './node_modules/@xterm/addon-webgl/lib/addon-webgl.mjs';
import {CabinetRenderer} from '../../lib/crt/cabinets/gpu.mjs';
import {screenUV} from '../../lib/crt/cabinets/model.mjs';
import {coordinate} from './video.mjs';
import {optics} from './optics.mjs';
import {Source} from './source.mjs';
import {framing,loupe} from './camera.mjs';

// Match physical pixels up to a bounded allocation on very large displays.
// The cabinet bitmap and the beam have independent sampling grids.
export function pixels(w,h,dpr,budget){
  const scale=Math.min(dpr,Math.sqrt(budget/(w*h)),8192/Math.max(w,h));
  return [Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale))];
}
export function sampling(quality,dpr,width,flat){
  if(quality==='eco')return 1;
  if(flat)return dpr;
  if(quality==='fine')return Math.max(2,dpr*1.35);
  return Math.max(dpr,Math.min(2,1320/width));
}
export function display(term,fail,{monaco,model,focus}){
  const area=document.querySelector('.viewport'), stage=document.querySelector('.stage');
  const picture=document.querySelector('.picture'), canvas=document.querySelector('#screen');
  const mount=document.querySelector('#terminal');
  let surface=term.element.querySelector('.xterm-screen');
  let listeners=[];
  let tint;
  let renderer,addon,source,profile,frame,dragging=false,projection;
  const camera=loupe(area,layout,focus);
  const plain=()=>document.body.dataset.view==='clean';

  const flat=()=>document.body.dataset.view==='flat';
  const dialog=document.querySelector('#explorer');
  let params,choice,timer,focused=document.hasFocus(),uploaded=false,lastChange=0,draws=0;
  let pending,lastPaint=-Infinity;
  let sweepStart=0,lastStop,nextFrame=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Coalesce presentation only. The PTY and xterm keep consuming every write.
  function changed({start,end}){
    if(plain()||document.hidden||dialog.open){uploaded=false;return;}
    if(pending){
      pending.start=Math.min(pending.start,start);
      pending.end=Math.max(pending.end,end);
    }else pending={start,end};
    if(!focused){
      const delay=lastPaint+125-performance.now();
      if(delay>0){
        if(!timer&&!frame)timer=setTimeout(refresh,delay);
        return;
      }
    }
    cancelAnimationFrame(frame);
    paint();
  }
  function paint(){
    frame=0;
    clearTimeout(timer);timer=0;
    const change=pending;
    pending=null;
    if(plain()||!profile||!source?.frame||!projection||source.frame.v.cols!==term.cols||source.frame.v.rows!==term.rows||document.hidden||dialog.open){
      if(change)uploaded=false;
      return;
    }
    try{
      const moving=choice.motion&&!reduced.matches&&focused;
      lastPaint=performance.now();
      const now=lastPaint/1000;
      const elapsed=(now-(params.sweep||params.pull||params.magnet?sweepStart:0))%86400;
      const wait=moving&&params.magnet?pulseDelay(params,elapsed):Infinity;
      let rows=null;
      const upload=!!change||!uploaded;
      if(upload){
        // Text damage limits the upload even if the effect needs the entire beam.
        const range=uploaded?change:null;
        const dirty=source.frame.update(term,range);
        source.upload(dirty);
        if(range&&!cadence(params))rows=dirty;
        uploaded=true;
        lastChange=now;
      }
      const expired=params.trail&&(!moving||now-lastChange>7*params.trail);
      const rate=moving?Math.max(wait===0?20:0,cadence(params,expired)):0;
      const seconds=moving?elapsed:1.75;
      source.draw(projected,seconds,rows,expired,upload);
      draws++;
      if(rate>24){
        // For explicitly selected fast snow, fit updates to the display
        // clock. Never delay a text edit or catch up several missed frames.
        nextFrame=Math.max(now,nextFrame+1/rate);
        if(nextFrame<=now||nextFrame>now+1/rate)nextFrame=now+1/rate;
        frame=requestAnimationFrame(tick);
      }else{
        nextFrame=0;
        if(rate)timer=setTimeout(refresh,1000/rate);
        else if(Number.isFinite(wait))timer=setTimeout(refresh,wait*1000);
      }
    }catch(error){console.warn('Picture unavailable',error);fallback();}
  }
  function tick(time){
    if(time/1000+.001<nextFrame)frame=requestAnimationFrame(tick);
    else paint();
  }
  function refresh(){if(!frame&&!plain()&&!document.hidden&&!dialog.open)frame=requestAnimationFrame(paint);}
  function pause(){
    clearTimeout(timer);timer=0;
    cancelAnimationFrame(frame);frame=0;
    pending=null;uploaded=false;
  }
  // Revealing the window or closing Themes does not imply keyboard focus.
  function resume(){pause();refresh();}
  window.addEventListener('blur',()=>{focused=false;resume();});
  window.addEventListener('focus',()=>{focused=true;resume();});
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
  const dark=term.options.theme;
  const commodore={...dark,background:'#292582',foreground:'#adadff',cursor:'#adadff',
    cursorAccent:'#292582',selectionBackground:'#6365b3',blue:'#9cabff'};
  let projected;
  const paper={background:'#c4c4c1',foreground:'#101114',cursor:'#121213',cursorAccent:'#eeeeea',
    selectionBackground:'#8999a7',black:'#121213',red:'#752321',green:'#15462d',yellow:'#634708',
    blue:'#192c68',magenta:'#602350',cyan:'#12484e',white:'#424241'};
  const themeFor=(id,color)=>color==='paper'?paper:color==='clean'&&id==='commodore-1702'?commodore:dark;
  function type(){
    const family=plain()?directFont:fontFamily(profile?.id);
    const theme=plain()?dark:themeFor(profile?.id,tint);
    if(term.options.fontFamily!==family)term.options.fontFamily=family;
    if(term.options.theme.background!==theme.background){
      term.options.theme=theme;
      uploaded=false;
    }
  }
  const tune=tuning({focus:()=>term.focus()},(next,values,color)=>{
    tint=color;
    if(lastStop!==next.stop){
      sweepStart=performance.now()/1000;
      lastStop=next.stop;
    }
    nextFrame=0;
    cancelAnimationFrame(frame);frame=0;
    choice=next;
    type();
    params=machinePicture(profile?.id,tint,choice);
    params.knobValues=values;
    params.flat=flat();
    if(!choice.motion||reduced.matches)delete params.trail;
    Object.freeze(params);
    clearTimeout(timer);timer=0;
    if(source&&profile)layout();
  });
  function layout(){
    const w=area.clientWidth,h=area.clientHeight;
    if(!w||!h||(!plain()&&!profile))return;
    if(plain())pause();
    type();
    stage.removeAttribute('style');
    const direct=flat()||plain(),v=model(profile?.id);
    const f=direct?{cx:.5,cy:.5,dx:1,dy:1}:framing(profile);
    if(document.body.dataset.view==='focus')camera.place(stage,w,h,f);
    const box=picture.getBoundingClientRect(),viewport=area.getBoundingClientRect();
    const quality=document.querySelector('#quality').value,eco=quality==='eco';
    // Allocate just the intersection with the window, even at 16×. The
    // picture element remains the full projection for selection and the IME.
    const left=Math.max(0,viewport.left-box.left),top=Math.max(0,viewport.top-box.top);
    const width=Math.min(viewport.right,box.right)-box.left-left;
    const height=Math.min(viewport.bottom,box.bottom)-box.top-top;
    if(width<=0||height<=0)return;
    const crop=[left/box.width,top/box.height,width/box.width,height/box.height];
    const scale=sampling(quality,devicePixelRatio,width,direct);
    const [cw,ch]=pixels(width,height,scale,eco?2073600:16777216);
    const span=direct?1:v.span;
    const aw=box.width*f.dx*v.aw/v.width*span*(direct?1:1.04),ah=box.height*f.dy*v.ah/v.height*span*(direct?1:1.08);
    const font=plain()?Math.max(14,Math.min(48,Math.floor(Math.min(w/term.cols/.6,h/term.rows)))):18;
    if(term.options.fontSize!==font)term.options.fontSize=font;
    const sw=parseFloat(surface.style.width),sh=parseFloat(surface.style.height);
    if(!sw||!sh)return;
    const sx=plain()?Math.min(w/sw,h/sh):aw/sw,sy=plain()?sx:ah/sh;
    Object.assign(mount.style,{width:sw+'px',height:sh+'px',left:f.cx*box.width-sw*sx/2+'px',
      top:f.cy*box.height-sh*sy/2+'px',transform:'scale('+sx+','+sy+')'});
    if(plain())return;
    if(canvas.width!==cw||canvas.height!==ch){
      canvas.width=cw;canvas.height=ch;renderer.controls=null;
    }
    Object.assign(canvas.style,{position:'absolute',left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
    const changed=source.setup(v,term.options.theme);
    if(changed)uploaded=false;
    if(changed||projection?.params!==params||projection?.signal.flat!==flat()){
      projection={params,signal:Object.freeze({...params,flat:flat(),video:v})};
    }
    projected=Object.freeze({...projection.signal,crop,signal:projection.signal});
    canvas.dataset.raster=cw+' × '+ch;
    canvas.dataset.signal=v.width+' × '+v.height;
    canvas.dataset.pitch=(box.height*f.dy*span*devicePixelRatio/v.height).toFixed(2);
    canvas.dataset.crop=crop.join(',');
    const diagnostics=document.querySelector('#render-info');
    diagnostics.textContent='Viewport '+Math.round(w*devicePixelRatio)+' × '+Math.round(h*devicePixelRatio)+
      '  ·  Output '+canvas.dataset.raster+'  ·  '+canvas.dataset.pitch+' px / line';
    refresh();
  }

  // Electron sends pixel deltas for a trackpad. xterm can interpret tiny
  // integer deltas as whole wheel notches. Accumulate in displayed rows and
  // include the bezel and margins, without intercepting application input.
  let fraction=0,lastWheel=-Infinity;
  area.addEventListener('wheel',e=>{
    if(e.defaultPrevented||!e.deltaY||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||
       e.target.closest('.dial')||term.buffer.active.type!=='normal'||term.modes.mouseTrackingMode!=='none')return;
    if(!term.buffer.active.baseY)return;
    const row=Math.max(12,Math.min(42,mount.getBoundingClientRect().height/term.rows));
    const delta=e.deltaMode===0?e.deltaY/row:e.deltaMode===1?e.deltaY:e.deltaY*term.rows;
    if(e.timeStamp-lastWheel>250||delta*fraction<0)fraction=0;
    lastWheel=e.timeStamp;
    fraction+=delta;
    const lines=Math.trunc(fraction);
    fraction-=lines;
    e.preventDefault();e.stopPropagation();
    if(lines)term.scrollLines(lines);
  },{capture:true,passive:false});

  // xterm measures client coordinates in unscaled CSS cells. Map through the
  // same spherical surface as the shader before xterm sees the native event.
  function mapMouse(event){
    if(event.type==='mousedown')dragging=mount.contains(event.target);
    const relevant=dragging||mount.contains(event.target);
    if(event.type==='mouseup')dragging=false;
    if(!relevant||(!plain()&&!profile))return;
    const rect=surface.getBoundingClientRect(),box=plain()?rect:picture.getBoundingClientRect();
    let u=(event.clientX-box.left)/box.width,v=(event.clientY-box.top)/box.height;
    if(!plain()){
      const point=flat()?[u,v]:screenUV(u,v,profile);
      if(!point||!source?.frame)return;
      const frame=source.frame;
      const span=flat()?1:frame.v.span;
      u=coordinate(((point[0]-.5)/span+.5)*frame.v.width,frame.x);
      v=coordinate(((point[1]-.5)/span+.5)*frame.v.height,frame.y);
    }
    Object.defineProperties(event,{
      clientX:{value:rect.left+u*parseFloat(surface.style.width)},
      clientY:{value:rect.top+v*parseFloat(surface.style.height)}
    });
  }
  for(const name of ['mousedown','mousemove','mouseup','wheel','contextmenu','click']){
    window.addEventListener(name,mapMouse,true);
  }
  window.addEventListener('blur',()=>{dragging=false;});
  function dispose(){
    pause();
    source?.dispose();
    renderer?.dispose();
    detach();
    renderer=addon=source=profile=null;
  }
  function fallback(){
    if(lost)return;
    lost=true;dispose();
    fail();
  }
  async function load(id){
    try{
      if(!renderer){
        attach(term);
        renderer=new CabinetRenderer(canvas,512,342,{transparent:true,compact:true,optics});
        source=new Source(renderer,monaco);
      }
      const m=await renderer.load(id);
      if(!m||!renderer)return;
      profile=m;
      camera.reset();
      tune.mount(m);
      document.body.dataset.front=id;
      picture.style.aspectRatio=m.bake.output.join('/');
      layout();
      return m;
    }catch{fallback();}
  }
  canvas.addEventListener('webglcontextlost',fallback,{once:true});
  const observer=new ResizeObserver(layout);
  function detach(){
    observer.disconnect();
    for(const l of listeners)l.dispose();
    listeners=[];
    term.textarea.removeEventListener('focus',refresh);
    term.textarea.removeEventListener('blur',refresh);
    // xterm removes its canvas, but the browser can keep its WebGL context
    // alive until GC and evict the cabinet context during rapid tab switches.
    const retired=surface.querySelector('canvas:last-of-type')?.getContext('webgl2');
    addon?.dispose();
    if(retired&&!retired.isContextLost())retired.getExtension('WEBGL_lose_context')?.loseContext();
    addon=null;
  }
  function attach(next){
    detach();
    term=next;fraction=0;
    surface=term.element.querySelector('.xterm-screen');
    uploaded=dragging=false;
    if(source)source.beam.params=null; // Never carry phosphor history between shells.
    if(!lost){
      addon=new WebglAddon(true);
      term.loadAddon(addon);
      addon.onContextLoss(fallback);
      uploaded=false;
      listeners.push(term.onRender(changed),
        term.onSelectionChange(()=>term.refresh(0,term.rows-1)));
      term.textarea.addEventListener('focus',refresh);
      term.textarea.addEventListener('blur',refresh);
    }
    observer.observe(surface);
  }
  let lost=false;
  return {load,layout,dispose,attach,camera,tune,pause,resume,themeFor,get focused(){return focused;},get draws(){return draws;}};
}
