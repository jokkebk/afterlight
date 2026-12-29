const assert=require('node:assert/strict');
const test=require('node:test');
const monaco=require('../monaco.cjs');
const source='../../../lib/crt/cabinets/fonts/';

test('printable ASCII matrices have distinct glyphs and full rows',async()=>{
  const data=await import(source+'matrices.mjs');
  for(const [id,count] of Object.entries({pc:8,home:8,five:7})){
    const chars=data[id];
    assert.equal(chars.length,95);
    assert.equal(new Set(chars).size,95);
    assert.match(chars[0],/^0+$/);
    for(const glyph of chars){
      assert.equal(glyph.length,count*2);
      assert.match(glyph,/^[0-9a-f]+$/);
    }
  }
});

test('generated typeface has a complete sfnt directory and a fixed advance',async()=>{
  const {bitmapFont}=await import(source+'sfnt.mjs');
  const bytes=Buffer.from(bitmapFont('TestFace',{32:[0],65:[2,5,7,5],229:[2,5,2,7,5]},3));
  const table={};
  let sum=0;
  for(let i=0;i<bytes.length;i+=4)sum=(sum+bytes.readUInt32BE(i))>>>0;
  assert.equal(sum,0xb1b0afba);
  for(let i=0;i<bytes.readUInt16BE(4);i++){
    const p=12+16*i,start=bytes.readUInt32BE(p+8),end=start+bytes.readUInt32BE(p+12);
    assert.ok(start%4===0&&end<=bytes.length);
    table[bytes.toString('ascii',p,p+4)]=bytes.subarray(start,end);
  }
  assert.equal(table.maxp.readUInt16BE(4),4);
  for(let i=0;i<4;i++)assert.equal(table.hmtx.readUInt16BE(i*4),600);
  assert.equal(table.loca.readUInt32BE(16),table.glyf.length);
});

test('installed Monaco strike includes the same ring on both Swedish forms of A',
  {skip:!monaco&&'No compatible system strike'},()=>{
    assert.equal(Object.keys(monaco).length,103);
    const accent=ch=>monaco[ch.charCodeAt(0)].filter(Boolean).slice(0,3);
    assert.deepEqual(accent('å'),accent('Å'));
    assert.notDeepEqual(accent('å'),accent('ä'));
  });

test('the Macintosh fallback fits the original cell pitch and leaves a gap',async()=>{
  const {matrix}=await import(source+'index.mjs');
  const {width,glyphs}=matrix('mac-128k');
  assert.equal(width,6);
  assert.equal(Object.keys(glyphs).length,103);
  assert.equal(new Set(Object.values(glyphs).map(rows=>rows.join())).size,103);
  for(const rows of Object.values(glyphs)){
    assert.equal(rows.length,12);
    assert.ok(rows.every(row=>row>=0&&row<64&&!(row&1)));
  }
  if(monaco)assert.equal(matrix('mac-128k',monaco).glyphs,monaco);
});

test('each cabinet has a supported picture and phosphor',async()=>{
  const {machines,stops,colors}=await import('../signal.mjs');
  assert.equal(Object.keys(machines).length,7);
  for(const [color,id,amount] of Object.values(machines)){
    assert.ok(colors.includes(color));
    assert.ok(stops.some(s=>s.id===id));
    assert.ok(amount>0&&amount<=100);
  }
});
