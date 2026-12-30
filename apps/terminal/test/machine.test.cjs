const test=require('node:test');
const assert=require('node:assert/strict');
const {machine,cardPNG,readCard}=require('../machine.mjs');
const {signals,modes}=require('../video.mjs');
const {factory}=require('../themes.mjs');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const state={model:'terminal-74',mode:'1',grid:'fit',view:'desk',graphics:true,...factory('terminal-74')};
const save=async s=>Buffer.from(await cardPNG(png,s).arrayBuffer());

test('machine PNG preserves settings across cabinets and excludes session and theme data',async()=>{
  for(const model in signals)for(const mode of modes(model)){
    const info={...state,model,mode:mode.id,...factory(model)};
    const bytes=await save({...info,folder:'PRIVATE',command:'PRIVATE',text:'PRIVATE',label:'PRIVATE',
      choice:{...info.choice,label:'PRIVATE',custom:{base:'bloom',edits:{secret:'PRIVATE'}}}});
    assert.ok(!bytes.includes('PRIVATE'));
    assert.deepEqual(readCard(bytes),{version:1,...info});
    const length=bytes.readUInt32BE(33);
    assert.deepEqual(bytes.subarray(45+length),png.subarray(33));
  }
  const custom={...state,grid:'99x42',mode:'1080x420',graphics:false,choice:{stop:'custom',amount:30,
    previous:'clean',motion:false,custom:{base:'raster',amount:30,edits:{bloom:35}}}};
  assert.deepEqual(readCard(await save(custom)),{version:1,...custom});
});
test('machine PNG rejects ordinary, truncated, corrupt and ambiguous settings',async()=>{
  const bytes=await save(state);
  const corrupt=Buffer.from(bytes);
  corrupt[corrupt.indexOf('terminal-74')]^=1;
  for(const data of [png,bytes.subarray(0,-1),corrupt,Buffer.concat([bytes.subarray(0,-12),bytes.subarray(33)])])
    assert.throws(()=>readCard(data));
  for(const invalid of [{model:'__proto__'},{model:'../shell'},{mode:'9999x9999'},{grid:'2x2'},{view:'file:'},
      {color:'unknown'},{graphics:1},{choice:{stop:'something else'}}])assert.throws(()=>machine({...state,...invalid}));
});

const {pack,unpack,skyline,scanSkyline}=require('../skyline.mjs');
const {imageInfo}=require('../card-image.mjs');
const {controls}=require('../signal.mjs');
test('Night Shift round trips all standard signals and optional custom fields',()=>{
  for(const model in signals)for(const mode of modes(model)){
    const info={...state,model,mode:mode.id,...factory(model)};
    assert.deepEqual(unpack(pack(info)),machine(info));
    assert.deepEqual(skyline(info),skyline({...info,folder:'PRIVATE',command:'PRIVATE',label:'PRIVATE'}));
    assert.ok(skyline(info).every(line=>/^[ -~]+$/.test(line)&&line.length<=signals[model][2]));
  }
  for(const edits of [{},{snowHz:0,texture:0,period:3.1},Object.fromEntries(controls.map(c=>[c.id,c.max]))]){
    const s={...state,mode:'2048x1200',grid:'300x120',graphics:false,view:'flat',choice:{
      stop:'custom',previous:'clean',amount:0,motion:false,snowHz:60,custom:{base:'snow',amount:100,edits}
    }};
    assert.deepEqual(unpack(pack(s)),machine(s));
  }
});
test('skyline corrects one bad window per block and rejects corrupt data',()=>{
  const bits=pack(state);
  assert.equal(bits.length,288);
  for(let n=0;n<288;n++){
    const damaged=bits.split('').map(Number);
    damaged[n]^=1;
    assert.deepEqual(unpack(damaged),machine(state));
  }
  const multiple=bits.split('').map(Number);
  for(let i=0;i<12;i++)multiple[i]^=1;
  assert.deepEqual(unpack(multiple),machine(state));
  multiple[12]^=1;
  assert.equal(unpack(multiple),null);
  assert.equal(unpack(bits.slice(1)),null);
  assert.equal(scanSkyline(new Uint8Array(1280*1006),1280,1006),null);
});
test('image boundary accepts stripped PNG and bounds encoded dimensions',async()=>{
  assert.equal(imageInfo(png).metadata,null);
  assert.deepEqual(imageInfo(await save(state)).metadata,machine(state));
  const large=Buffer.from(png);
  large.writeUInt32BE(4096,16);large.writeUInt32BE(4096,20);
  assert.throws(()=>imageInfo(large));
  for(const offset of [4,8,12]){
    const invalid=Buffer.from(png);invalid[offset]^=1;
    assert.throws(()=>imageInfo(invalid));
  }
  const broken=await save(state);
  broken[broken.indexOf('terminal-74')]^=1;
  assert.throws(()=>imageInfo(broken));
  for(const invalid of [Buffer.alloc(10),Buffer.alloc(65),Buffer.alloc(50,255),Buffer.from('ffd8ffca00010203'.repeat(7),'hex')])
    assert.throws(()=>imageInfo(invalid));
});
