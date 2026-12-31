const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const lab='../../../lib/crt/cabinets/';

test('each model has 20 distinct, audible contacts with headroom and prompt attacks',async()=>{
  const {alignContact}=await import(lab+'keyboard-audio.mjs');
  const seen=new Set(),length=4608;
  for(const id of ['terminal-74','aster-73','commodore-1702','ibm-5153','adm-3a','dec-vt100','mac-128k']){
    const file=fs.readFileSync(path.resolve(__dirname,lab,'sounds',id+'.wav'));
    assert.equal(file.toString('ascii',0,4),'RIFF');
    assert.equal(file.readUInt16LE(22),1);
    assert.equal(file.readUInt32LE(24),32000);
    assert.equal(file.readUInt16LE(34),16);
    const start=file.indexOf('data')+8;
    assert.equal(file.length-start,20*length*2);
    for(let i=0;i<20;i++){
      const bytes=file.subarray(start+i*length*2,start+(i+1)*length*2);
      const samples=Array.from({length},(_,n)=>bytes.readInt16LE(n*2)/32768);
      const peak=Math.max(...samples.map(Math.abs));
      assert.ok(peak>.03&&peak<.85,id+' contact '+i);
      assert.ok(Math.abs(samples[0])<.001&&Math.abs(samples.at(-1))<.001);
      const aligned=alignContact(Float32Array.from(samples));
      assert.equal(Math.abs(aligned[0]),0);
      assert.equal(Math.max(...aligned.map(Math.abs)),peak);
      assert.ok(aligned.subarray(0,33).some(x=>Math.abs(x)>=peak*.25),id+' attack '+i);
      seen.add(bytes.toString('base64'));
    }
  }
  assert.equal(seen.size,140);
});

test('strike and release pools stay separate with bounded variation and no repeats',async()=>{
  const {variations}=await import(lab+'keyboard-audio.mjs');
  let seed=73;
  const pick=variations(()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32));
  for(const [name,from,split,end] of [['A',0,6,10],['Space',10,13,15],['Return',15,18,20]]){
    const previous=new Map(),slots=new Set(),rates=new Set(),gains=new Set();
    for(let i=0;i<200;i++){
      const down=i%2===0;
      const {slot,rate,gain}=pick({name,x:0,size:1},down);
      assert.ok(down?slot>=from&&slot<split:slot>=split&&slot<end);
      assert.notEqual(slot,previous.get(down));
      previous.set(down,slot);
      assert.ok(rate>.97&&rate<1.03&&gain>=.9&&gain<=1.08);
      slots.add(slot);rates.add(rate);gains.add(gain);
    }
    assert.equal(slots.size,end-from);
    assert.ok(rates.size>10&&gains.size>10);
  }
});

test('the output rests after a pause and wakes for a key, focus or a visible desk',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const calls=[],listeners={},observers=[];
  const element=()=>({setAttribute(){},removeAttribute(){},append(){},querySelector:element});
  const node=()=>({gain:{setTargetAtTime(){}},pan:{},playbackRate:{},connect:n=>n,disconnect(){},start(){calls.push('play');}});
  class Offline{
    async decodeAudioData(){return {length:20*4608,getChannelData:()=>new Float32Array(20*4608).fill(.5)};}
    createBuffer(){return {copyToChannel(){}};}
  }
  // As in Chromium, the state changes some time after the request.
  class Context{
    state='running';currentTime=0;
    constructor(){calls.push('open');}
    async suspend(){calls.push('suspend');}
    async resume(){calls.push('resume');}
    close(){calls.push('close');}
    createGain=node;createBufferSource=node;createStereoPanner=node;
  }
  const globals={
    document:{hidden:false,body:{},createElement:element,querySelector:element,addEventListener(){}},
    window:{addEventListener:(name,f)=>{listeners[name]=f;}},
    MutationObserver:class{constructor(f){observers.push(f);}observe(){}},
    localStorage:{getItem:()=>null},
    navigator:{userActivation:{hasBeenActive:true}},
    fetch:async()=>({ok:true,arrayBuffer:async()=>null}),
    OfflineAudioContext:Offline,AudioContext:Context,
  };
  for(const [name,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});
    t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name]);
  }
  const {keyboardAudio}=await import(lab+'keyboard-audio.mjs');
  let visible=true;
  const audio=keyboardAudio({},{},()=>visible),key={index:1,name:'A',x:0,size:1};
  const next=()=>calls.splice(0);
  await audio.select('terminal-74');
  assert.deepEqual(next(),['open']);
  t.mock.timers.tick(20000);
  audio.sound(key,true);audio.sound(key,false);
  t.mock.timers.tick(29999);
  assert.deepEqual(next(),['play','play'],'typing keeps the output open');
  t.mock.timers.tick(1);
  assert.deepEqual(next(),['suspend']);
  audio.sound(key,true);audio.sound(key,false);
  assert.deepEqual(next(),['resume','play','play'],'a key wakes it before the state has settled');
  t.mock.timers.tick(30000);
  listeners.focus();
  assert.deepEqual(next(),['suspend','resume']);
  visible=false;observers[0]();
  t.mock.timers.tick(60000);
  assert.deepEqual(next(),['suspend'],'hidden desk rests once');
  listeners.focus();
  assert.deepEqual(next(),[]);
  visible=true;observers[0]();
  assert.deepEqual(next(),['resume']);
  listeners.pagehide();
  t.mock.timers.tick(60000);
  assert.deepEqual(next(),['close']);
});
