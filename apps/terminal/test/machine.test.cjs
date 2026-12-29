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
