const assert=require('node:assert/strict');
const test=require('node:test');
const {Frame}=require('../frame.mjs');
const {video,signals}=require('../video.mjs');
const theme={foreground:'#ffffff',background:'#000000',selectionBackground:'#888888'};
const frame=(model,mode,grid)=>new Frame({...video(model,mode,grid),graphics:true},null,theme);

// Read the actual signal, including cells straddling a byte on the Mac.
function pixel(f,x,y){
  if(f.mono)return f.bytes[y*f.stride+(x>>3)]&(128>>(x&7))?255:0;
  return f.pixels[y*f.stride+x]&255;
}
function cell(f,x,y){
  return Array.from({length:f.y[y+1]-f.y[y]},(_,j)=>
    Array.from({length:f.x[x+1]-f.x[x]},(_,i)=>pixel(f,f.x[x]+i,f.y[y]+j)));
}

test('all box and block elements have a native bitmap on every Museum signal',()=>{
  for(const id in signals){
    const f=frame(id);
    for(let n=0;n<160;n++){
      const ch=String.fromCharCode(0x2500+n),x=n%40,y=Math.floor(n/40);
      f.cell(x,y,ch);
      const values=cell(f,x,y).flat();
      assert.ok(values.some(Boolean),id+' '+ch);
      assert.ok(values.every(v=>v===0||v===255));
    }
  }
});

test('border joins reach the adjacent cell on one-bit, fractional and wide grids',()=>{
  for(const f of [frame('mac-128k'),frame('terminal-74','1','113x31'),frame('dec-vt100','wide'),
    frame('ibm-5153','2048x1200','40x10')]){
    for(const [s,strokes] of [['┌─┬─┐│',1],['╭───╮│',1],['┏━┳━┓┃',2],['╔═╦═╗║',2]]){
      f.clear();
      for(let x=0;x<5;x++)f.cell(x,1,s[x]);
      f.cell(0,2,s[5]);
      for(let x=0;x<4;x++){
        const end=cell(f,x,1).map(row=>row.at(-1)),start=cell(f,x+1,1).map(row=>row[0]);
        assert.equal(end.filter(Boolean).length,strokes);
        assert.deepEqual(end,start);
      }
      const bottom=cell(f,0,1).at(-1);
      assert.equal(bottom.filter(Boolean).length,strokes);
      assert.deepEqual(bottom,cell(f,0,2)[0]);
    }
    f.clear();
    f.cell(1,1,'█');
    assert.ok(cell(f,1,1).flat().every(v=>v===255));
    for(const [x,y] of [[0,1],[2,1],[1,0],[1,2]])assert.ok(cell(f,x,y).flat().every(v=>v===0));
  }
});

test('fractional blocks tile, eighths progress and shade phase crosses odd cell boundaries',()=>{
  for(const f of [frame('mac-128k'),frame('adm-3a'),frame('terminal-74','1','113x31')]){
    for(const [a,b] of ['▀▄','▌▐','▚▞','▖▜','▘▟']){
      f.clear();f.cell(1,1,a);
      const first=cell(f,1,1).flat();
      f.clear();f.cell(1,1,b);
      assert.ok(cell(f,1,1).flat().every((v,i)=>v+first[i]===255));
    }
    let previous=0;
    for(const ch of '▁▂▃▄▅▆▇█'){
      f.clear();f.cell(1,1,ch);
      const pixels=cell(f,1,1).flat().filter(Boolean).length;
      assert.ok(pixels>previous);
      previous=pixels;
    }
    f.clear();
    for(let x=0;x<3;x++)for(let y=0;y<3;y++)f.cell(x,y,'▒');
    for(let i=f.x[0];i<f.x[3];i++)for(let j=f.y[0];j<f.y[3];j++)
      assert.equal(pixel(f,i,j),i%2===j%2?255:0);
  }
});

test('graphics are optional and preserve text, selection, cursor and hidden cells',()=>{
  const f=new Frame(video('terminal-74'),null,theme);
  assert.equal(f.graphics,false);
  // A test strike makes the ordinary font path deterministic without a browser.
  f.font.glyphs[0x2588]=[512];
  f.cell(0,0,'█');f.cell(1,0,'A');
  const normal=f.bytes.slice(),letter=cell(f,1,0);
  f.clear();f.graphics=true;
  f.cell(0,0,'█');f.cell(1,0,'A');
  assert.ok(cell(f,0,0).flat().every(v=>v===255));
  assert.deepEqual(cell(f,1,0),letter);
  f.clear();f.graphics=false;
  f.cell(0,0,'█');f.cell(1,0,'A');
  assert.deepEqual(f.bytes,normal);

  const m=frame('mac-128k');
  m.cell(1,0,'│');m.cell(2,0,'│',1,null,true);m.cell(3,0,'│',1,null,false,true);
  assert.deepEqual(cell(m,2,0),cell(m,3,0));
  assert.deepEqual(cell(m,2,0).flat(),cell(m,1,0).flat().map(x=>255-x));
  f.graphics=true;
  f.cell(2,0,'─',1,null,true);
  assert.deepEqual(new Set(cell(f,2,0).flat()),new Set([136,255]));
  f.cell(3,0,'█',1,null,true);
  assert.ok(cell(f,3,0).flat().every(v=>v===136));
  f.clear();
  const hidden=Object.freeze({isInvisible:()=>true,isUnderline:()=>false,isStrikethrough:()=>false,
    isInverse:()=>false,isBgDefault:()=>true,isFgDefault:()=>true,isDim:()=>false});
  f.cell(3,0,'█',1,hidden);
  assert.ok(cell(f,3,0).flat().every(v=>!v));
});
