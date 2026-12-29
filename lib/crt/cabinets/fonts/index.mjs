import {pc,home,five} from './matrices.mjs';
import {bitmapFont} from './sfnt.mjs';

// Each machine uses its own dot pitch inside the same terminal advance.
// The VT100 uses the project's original dot glyphs and a wider raster.
const faces={
  'dec-vt100':['AfterlightVT100',10,five,r=>[0,0,...r.map(v=>v<<2),0]],
  'commodore-1702':['AfterlightC64',8,home,r=>[0,...r,0]],
  'ibm-5153':['AfterlightCGA',9,pc,r=>[0,...r.map(v=>v<<1),0]],
  'adm-3a':['AfterlightADM',7,five,r=>[0,...r.map(v=>v<<1),0,0]],
  'aster-73':['AfterlightAster',7,five,r=>[0,...r.map(v=>v<<1),0],true],
  'terminal-74':['Afterlight74',10,pc,r=>[0,...r.map(v=>v<<1),0,0]],
  'mac-128k':['AfterlightMonaco',6]
};
export const directFont='Menlo, monospace';
const loaded=new Set();
export function fontFamily(id){
  const name=faces[id]?.[0];
  const fallback=id==='mac-128k'?'Monaco, '+directFont:directFont;
  return loaded.has(name)?name+', '+fallback:fallback;
}
function characters(data,shape,width){
  const letters={};
  data.forEach((s,i)=>letters[i+32]=shape(s.match(/../g).map(v=>parseInt(v,16))));
  // Nordic additions to the ASCII matrices. Keep a gap above the cap line.
  for(const [ch,base] of Object.entries({Ä:'A',Å:'A',Ö:'O',Ü:'U',ä:'a',å:'a',ö:'o',ü:'u'})){
    const rows=letters[base.charCodeAt(0)].slice();
    const start=rows.findIndex(Boolean);
    const ring=ch==='Å'||ch==='å',shift=Math.floor((width-4)/2);
    const accent=ring?[4,10,4]:[10];
    // Use spare rows below capitals first, retaining every stroke of the base.
    for(let i=start;i<=accent.length&&rows.at(-1)===0;i++){
      rows.pop();rows.unshift(0);
    }
    const offset=Math.max(0,rows.findIndex(Boolean)-accent.length-1);
    accent.forEach((v,i)=>rows[offset+i]|=v<<shift);
    letters[ch.charCodeAt(0)]=rows;
  }
  return letters;
}
// Use the original first-party lettering at the Mac's native cell pitch when
// Monaco is unavailable. The right column stays clear between adjacent cells.
let macFallback;
const macRows=monaco=>monaco??(macFallback??=characters(five,r=>[0,0,...r.map(v=>v<<1),0,0,0],6));
// Share the unscaled rows with the terminal's signal generator.
export function matrix(id,monaco){
  const [,width,data,shape]=faces[id];
  // Strip the extra bearings used only by the scalable terminal face.
  if(id==='ibm-5153'||id==='commodore-1702')return {width:8,glyphs:characters(data,r=>r,8)};
  if(id==='adm-3a')return {width,glyphs:characters(data,r=>[0,...r.map(v=>v<<1),0],width)};
  return {width,glyphs:data?characters(data,shape,width):macRows(monaco)};
}
export async function prepareFonts(monaco){
  await Promise.all(Object.values(faces).map(async ([name,width,data,shape,dots])=>{
    if(loaded.has(name))return;
    try{
      const glyphs=data?characters(data,shape,width):macRows(monaco);
      const font=new FontFace(name,bitmapFont(name,glyphs,width,dots));
      document.fonts.add(await font.load());
      loaded.add(name);
    }catch(error){console.warn('Unable to load '+name,error);}
  }));
}
