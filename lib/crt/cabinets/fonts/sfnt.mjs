// Minimal TrueType writer for fixed-pitch rows of dots. Construct once at
// face selection, then let xterm handle rasterisation, fallback and caching.
// Coordinates in a 600 × 1000 unit cell keep the PTY grid independent of font.
const u16=(...a)=>a.flatMap(v=>[(v>>8)&255,v&255]);
const u32=(...a)=>a.flatMap(v=>u16(v>>>16,v));
const ascii=s=>Array.from(s,c=>c.charCodeAt(0));
function sum(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let s=0;
  for(let i=0;i<bytes.length;i+=4)s=(s+view.getUint32(i))>>>0;
  return s;
}
function pack(tables){
  const entries=Object.entries(tables).sort(([a],[b])=>a<b?-1:1);
  const bytes=new Uint8Array(12+entries.length*16+entries.reduce((n,[,v])=>n+((v.length+3)&~3),0));
  // Ten tables, search range 8 × 16, entry selector log2(8).
  bytes.set([...u32(65536),...u16(10,128,3,32)]);
  let offset=172,head;
  entries.forEach(([tag,data],i)=>{
    if(tag==='head')head=offset;
    bytes.set(data,offset);
    const end=offset+((data.length+3)&~3);
    bytes.set([...ascii(tag),...u32(sum(bytes.subarray(offset,end)),offset,data.length)],12+i*16);
    offset=end;
  });
  new DataView(bytes.buffer).setUint32(head+8,0xb1b0afba-sum(bytes));
  return bytes;
}
function nameTable(family){
  const values=[family,'Regular',family+' Regular',family,'Version 1.0',family.replace(/ /g,'')];
  let strings=[],records=[];
  values.forEach((value,i)=>{
    const data=u16(...ascii(value));
    records.push(...u16(3,1,0x409,i+1,data.length,strings.length));
    strings.push(...data);
  });
  return [...u16(0,values.length,6+records.length),...records,...strings];
}
function charMap(codes){
  // Unicode BMP, format 4. A single delta maps each continuous run.
  const ends=[],starts=[],deltas=[];
  codes.forEach((v,i)=>{
    if(v-1===ends.at(-1))ends[ends.length-1]=v;
    else {starts.push(v);ends.push(v);deltas.push(i+1-v);}
  });
  starts.push(65535);ends.push(65535);deltas.push(1);
  const n=starts.length,k=Math.floor(Math.log2(n)),r=2<<k;
  return [...u16(0,1,3,1),...u32(12),...u16(4,16+8*n,0,2*n,r,k,2*n-r,...ends,0,...starts,...deltas,...starts.map(()=>0))];
}
function glyph(rows,width,dots){
  const x=[],y=[],end=[];
  for(const [j,row] of rows.entries()){
    for(let i=0;i<width;i++){
      if(!(row&(1<<(width-1-i))))continue;
      const left=i;
      while(!dots&&i+1<width&&row&(1<<(width-2-i)))i++;
      const points=dots?[[.25,.04],[.04,.25],[.04,.75],[.25,.96],[.75,.96],[.96,.75],[.96,.25],[.75,.04]]:
        [[0,0],[0,1],[i-left+1,1],[i-left+1,0]];
      for(const [a,b] of points){
        x.push(Math.round(600*(left+a)/width));
        y.push(800-Math.round(1000*(j+b)/rows.length));
      }
      end.push(x.length-1);
    }
  }
  if(!x.length)return {data:[],lsb:0};
  const delta=a=>u16(...a.map((v,i)=>v-(a[i-1]??0)));
  const lsb=Math.min(...x);
  const data=[...u16(end.length,lsb,Math.min(...y),Math.max(...x),Math.max(...y),...end,0),
    ...x.map(()=>1),...delta(x),...delta(y)];
  return {data,lsb};
}
export function bitmapFont(name,characters,width,dots=false){
  const codes=Object.keys(characters).map(Number).sort((a,b)=>a-b);
  const n=codes.length+1,loca=[],glyf=[],hmtx=[];
  for(const code of [0,...codes]){
    const {lsb,data}=glyph(characters[code]??[],width,dots);
    hmtx.push(...u16(600,lsb));loca.push(...u32(glyf.length));glyf.push(...data);
    while(glyf.length%4)glyf.push(0);
  }
  loca.push(...u32(glyf.length));
  return pack({
    head:[...u32(65536,65536,0,0x5f0f3cf5),...u16(3,1000),...u32(0,3800000000,0,3800000000),
      ...u16(0,-200,600,800,0,8,2,1,0)],
    hhea:[...u32(65536),...u16(800,-200,0,600,0,0,600,1,0,0,0,0,0,0,0,n)],
    maxp:[...u32(65536),...u16(n,768,96,0,0,1,0,0,0,0,0,0,0,0)],
    'OS/2':[...u16(0,600,400,5,0,650,600,0,75,650,600,0,350,50,300,0),
      2,11,5,9,0,0,0,0,0,0,...u32(3,0,0,0),...ascii('AFLT'),...u16(64,32,codes.at(-1),800,-200,0,800,200)],
    post:[...u32(0x30000,0),...u16(-110,45),...u32(1,0,0,0,0)],
    cmap:charMap(codes),name:nameTable(name),glyf,hmtx,loca
  });
}
