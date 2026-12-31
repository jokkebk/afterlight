// The atlas contains 20 isolated contacts. Each key family has a pool for
// bottoming out and a second, quieter pool for the return spring.
const groups={ordinary:[[0,6],[6,4]],Space:[[10,3],[13,2]],Return:[[15,3],[18,2]]};
groups.Enter=groups.Return;
const rate=32000,frames=4608;
const storageKey='afterlight.keyVolume';
// An open output costs about 3% of a core, even in silence.
const idleAfter=30000;
const banks=new Map();

// Keep a millisecond of the recorded lead-in, with a tiny fade to avoid
// introducing a hard edge. Align once per sample, outside the input path.
export function alignContact(samples){
  let peak=0;
  for(const x of samples)peak=Math.max(peak,Math.abs(x));
  const attack=samples.findIndex(x=>Math.abs(x)>=peak*.25);
  const start=Math.max(0,attack-rate/1000);
  const contact=samples.subarray(start);
  for(let i=0;i<16;i++)contact[i]*=i/16;
  return contact;
}

async function decode(id){
  const res=await fetch(new URL('sounds/'+id+'.wav',import.meta.url));
  if(!res.ok)throw Error('Missing keyboard audio');
  const decoder=new OfflineAudioContext(1,1,rate);
  const buffer=await decoder.decodeAudioData(await res.arrayBuffer());
  if(buffer.length!==20*frames)throw Error('Invalid keyboard audio');
  const samples=buffer.getChannelData(0);
  return Array.from({length:20},(_,i)=>{
    const take=decoder.createBuffer(1,frames,rate);
    take.copyToChannel(alignContact(samples.subarray(i*frames,(i+1)*frames)),0);
    return take;
  });
}

// Never choose the same recording twice in succession within a pool.
export function variations(random=Math.random){
  const recent=new Map();
  return (key,down)=>{
    const [start,count]=(groups[key.name]??groups.ordinary)[down?0:1];
    const previous=recent.get(start);
    let slot=start+Math.floor(random()*(previous===undefined?count:count-1));
    if(previous!==undefined&&slot>=previous)slot++;
    recent.set(start,slot);
    const wide=key.size>1.3&&!groups[key.name];
    return {slot,rate:(wide ? .957 : 1)*2**((random()-random())*.038),
      gain:.90+random()*.18,pan:Math.abs(key.x)<2?0:Math.sign(key.x)*.18};
  };
}

export function keyboardAudio(board,entry,enabled){
  const pick=variations(),held=new Map();
  // A negative volume remembers the previous level while muted.
  let ctx,output,active,bank,volume=55,resting=false,idle;
  const panel=document.createElement('div');
  panel.className='key-audio';
  panel.innerHTML=`
    <button id="key-sound" type="button" aria-label="Key sounds">
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor"
        stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z"/>
        <path class="waves" d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>
        <path class="silent" d="m16 10 5 5m0-5-5 5"/>
      </svg>
    </button>
    <input type="range" min="0" max="100" step="1" aria-label="Key volume">`;
  document.querySelector('.strip').append(panel);
  const toggle=panel.querySelector('button'),slider=panel.querySelector('input');
  try{
    const saved=Number(localStorage.getItem(storageKey)??volume);
    if(Number.isInteger(saved)&&Math.abs(saved)<=100&&saved!==0)volume=saved;
  }catch{/* Private browsing may disable storage. */}
  // Warm the device as soon as typing is enabled. Browsers that require
  // a gesture will resume on the first input. Rest after a pause in typing;
  // the next key or a return to the window wakes the device again.
  // ctx.state lags behind suspend(), so remember what was asked for.
  function rest(){
    clearTimeout(idle);
    if(!ctx||resting)return;
    resting=true;
    ctx.suspend().catch(()=>{});
  }
  function prepare(){
    if(!bank||volume<0||!enabled()||document.hidden){
      held.clear();
      // Discard queued releases so restoring the desk cannot replay a stale tap.
      output?.disconnect();
      output=null;
      rest();
      return;
    }
    try{
      if(!ctx){
        ctx=new AudioContext({latencyHint:.001});
        resting=false;
      }
      if(!output){
        output=ctx.createGain();
        output.gain.value=volume/100;
        output.connect(ctx.destination);
      }
      if((resting||ctx.state!=='running')&&navigator.userActivation?.hasBeenActive!==false){
        resting=false;
        ctx.resume().catch(unavailable);
      }
      clearTimeout(idle);
      idle=setTimeout(rest,idleAfter);
    }catch{unavailable();}
  }
  function sync(){
    const on=volume>0;
    slider.value=on?volume:0;
    slider.title='Key volume · '+slider.value+'%';
    toggle.title=on?'Mute key sounds':'Enable key sounds';
    toggle.setAttribute('aria-pressed',String(on));
    prepare();
    if(output)output.gain.setTargetAtTime(volume/100,ctx.currentTime,.005);
  }
  function save(){
    try{localStorage.setItem(storageKey,String(volume));}catch{}
  }
  toggle.onpointerdown=e=>e.preventDefault();
  toggle.onclick=()=>{volume=-volume;sync();save();};
  slider.oninput=()=>{volume=Number(slider.value)||-55;sync();};
  slider.onchange=save;
  slider.onpointerup=()=>{if(!entry.hidden)entry.focus({preventScroll:true});};
  sync();

  function unavailable(){
    panel.removeAttribute('aria-busy');
    toggle.disabled=slider.disabled=true;
    toggle.title=slider.title='Keyboard audio unavailable';
    toggle.setAttribute('aria-pressed','false');
    bank=null;
    prepare();
  }
  async function select(id){
    active=id;bank=null;held.clear();
    if(!id){prepare();return;}
    panel.setAttribute('aria-busy','true');
    try{
      if(!banks.has(id))banks.set(id,decode(id));
      const loaded=await banks.get(id);
      if(id!==active)return;
      bank=loaded;
      panel.removeAttribute('aria-busy');
      toggle.disabled=slider.disabled=false;
      sync();
    }catch{
      banks.delete(id);
      if(id===active)unavailable();
    }
  }
  function sound(key,down){
    if(!enabled()||document.hidden){held.clear();return;}
    if(!bank||volume<=0||navigator.userActivation?.hasBeenActive===false)return;
    const press=held.get(key.index);
    if(down ? press!==undefined : press===undefined)return;
    try{
      prepare();
      if(!output||!bank)return;
      // Only a very brief tap needs separation between the two transients.
      const start=down?ctx.currentTime:Math.max(ctx.currentTime,press+.030+Math.random()*.008);
      if(down)held.set(key.index,start);else held.delete(key.index);
      const take=pick(key,down);
      const player=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
      player.buffer=bank[take.slot];
      player.playbackRate.value=take.rate;
      gain.gain.value=take.gain;
      pan.pan.value=take.pan;
      player.connect(gain).connect(pan).connect(output);
      player.start(start);
    }catch{unavailable();}
  }
  const visibility=new MutationObserver(prepare);
  visibility.observe(board,{attributes:true,attributeFilter:['hidden']});
  visibility.observe(document.body,{attributes:true,attributeFilter:['data-view']});
  document.addEventListener('visibilitychange',prepare);
  window.addEventListener('focus',prepare);
  window.addEventListener('pagehide',()=>{
    clearTimeout(idle);
    ctx?.close();
    ctx=output=null;
  });
  return {select,sound,reset:()=>held.clear()};
}
