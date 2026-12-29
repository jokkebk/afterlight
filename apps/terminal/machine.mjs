// A portable machine carries appearance only. Never spread a window, theme,
// session, arbitrary label or untrusted JSON object into a shared card.
import {colors,settings} from './signal.mjs';
import {signals,video} from './video.mjs';

export function machine({model,mode,grid,color,choice,view,graphics}){
  if(typeof model!=='string'||!Object.hasOwn(signals,model)||
     typeof mode!=='string'||typeof grid!=='string'||!colors.includes(color)||
     !['desk','tube','focus','flat'].includes(view)||typeof graphics!=='boolean')
    throw Error('Unsupported machine');
  const v=video(model,mode,grid);
  if(v.id!==mode||(grid!=='fit'&&grid!==v.grid))throw Error('Unsupported layout');
  const clean=settings(choice);
  if(clean.stop!==choice?.stop)throw Error('Unsupported effect');
  if(clean.stop!=='custom')delete clean.custom;
  return {version:1,model,mode,grid,color,choice:clean,view,graphics};
}

const signature=[137,80,78,71,13,10,26,10];
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const prefix=encoder.encode('Afterlight Machine\0\0\0\0\0'); // Uncompressed iTXt
const header=bytes=>signature.every((b,i)=>bytes[i]===b);
const viewOf=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
function checksum(bytes){
  let crc=-1;
  for(const byte of bytes){
    crc^=byte;
    for(let i=0;i<8;i++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1;
  }
  return ~crc>>>0;
}

// Only accept a fresh canvas PNG here. Insert one record after IHDR.
export function cardPNG(png,state){
  if(!header(png)||png.length<45||viewOf(png).getUint32(8)!==13)throw Error('Invalid PNG');
  const json=encoder.encode(JSON.stringify(machine(state)));
  const chunk=new Uint8Array(12+prefix.length+json.length),v=viewOf(chunk);
  v.setUint32(0,chunk.length-12);
  chunk.set(encoder.encode('iTXt'),4);
  chunk.set(prefix,8);
  chunk.set(json,8+prefix.length);
  v.setUint32(chunk.length-4,checksum(chunk.subarray(4,-4)));
  return new Blob([png.subarray(0,33),chunk,png.subarray(33)],{type:'image/png'});
}

export const maxCardBytes=16*1024*1024;
// The image is never decoded or displayed on import. Read one bounded settings
// record, ignore unrelated metadata and require the complete PNG envelope.
export function readCard(bytes){
  if(bytes.length>maxCardBytes||!header(bytes))throw Error('Expected PNG');
  const data=viewOf(bytes);
  let result,image=false;
  for(let i=8,count=0;i+12<=bytes.length&&count++<8192;){
    const len=data.getUint32(i),type=data.getUint32(i+4),start=i+8,end=start+len;
    if(end+4>bytes.length)break;
    if(i===8&&(type!==0x49484452||len!==13))break;
    if(type===0x69545874&&len>=prefix.length&&prefix.every((b,k)=>bytes[start+k]===b)){
      if(result||len>4096||checksum(bytes.subarray(i+4,end))!==data.getUint32(end))break;
      const raw=JSON.parse(decoder.decode(bytes.subarray(start+prefix.length,end)));
      if(raw?.version!==1)throw Error('Unsupported version');
      result=machine(raw);
    }
    if(type===0x49444154&&len)image=true; // IDAT
    if(type===0x49454e44){
      if(len===0&&image&&result&&end+4===bytes.length)return result;
      break;
    }
    i=end+4;
  }
  throw Error('Missing or damaged machine settings');
}
