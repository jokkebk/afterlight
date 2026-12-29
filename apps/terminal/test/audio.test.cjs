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
