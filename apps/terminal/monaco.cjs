// Use the installed Monaco strike only in memory. Do not copy the OS font
// into the app. If Apple changes the layout, fall back to local Monaco.
const fs=require('node:fs');
function monaco(){
  try{
    const font=fs.readFileSync('/System/Library/Fonts/Monaco.ttf');
    const u16=i=>font.readUInt16BE(i),u32=i=>font.readUInt32BE(i);
    const tables={};
    for(let i=12;i<12+16*u16(4);i+=16)tables[font.toString('ascii',i,i+4)]=u32(i+8);
    const {bloc,bdat,cmap}=tables;
    if(!bloc||!bdat||!cmap||u32(bloc)!==0x20000)return;
    // Resolve Unicode through the font's format 4 cmap. In particular, glyph
    // order in the strike differs from both Unicode and Mac Roman byte order.
    const map=cmap+u32(cmap+8);
    if(u16(cmap+4)!==0||u16(map)!==4)return;
    const stride=u16(map+6);
    function glyph(code){
      for(let end=map+14;end<map+14+stride;end+=2){
        if(code>u16(end))continue;
        const start=u16(end+stride+2);
        if(code<start)return 0;
        const delta=u16(end+stride*2+2),offset=end+stride*3+2;
        const index=u16(offset)?u16(offset+u16(offset)+2*(code-start)):code;
        return index?(index+delta)&65535:0;
      }
    }
    for(let i=0;i<u32(bloc+4);i++){
      const s=bloc+8+i*48;
      if(u16(s+44)!==0x0909||font[s+46]!==1)continue;
      const base=bloc+u32(s);
      // The first subtable of the Mac Roman strike contains ASCII and
      // the accented Nordic letters. Verify the indexing and advance.
      if(u16(base)!==0||u16(base+2)<129)return;
      const index=base+u32(base+4);
      if(u16(index)!==1||u16(index+2)!==1)return;
      const glyphs={};
      const codes=Array.from({length:95},(_,i)=>i+32).concat(Array.from('ÄÅÖÜäåöü',c=>c.charCodeAt(0)));
      for(const code of codes){
        const gid=glyph(code);
        if(!gid||gid>u16(base+2))return;
        const pos=bdat+u32(index+4)+u32(index+8+4*gid);
        const h=font[pos],w=font[pos+1],x=font.readInt8(pos+2),y=9-font.readInt8(pos+3);
        if(h>12||w>6||x<0||x+w>6||y<0||y+h>12||font[pos+4]!==6)return;
        const rows=Array(12).fill(0);
        for(let j=0;j<h;j++)rows[y+j]=font[pos+5+j]>>(2+x);
        glyphs[code]=rows;
      }
      if(glyphs[65].slice(2,9).join()!=='28,34,34,62,34,34,34')return;
      return glyphs;
    }
  }catch{/* No compatible bitmap strike installed. */}
}
module.exports=monaco();
