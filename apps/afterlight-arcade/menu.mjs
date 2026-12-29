// A small authored bitmap alphabet: menu lettering is part of the source raster.
const glyphs = {
 A:'01110/10001/10001/11111/10001/10001/10001',B:'11110/10001/10001/11110/10001/10001/11110',
 C:'01111/10000/10000/10000/10000/10000/01111',D:'11110/10001/10001/10001/10001/10001/11110',
 E:'11111/10000/10000/11110/10000/10000/11111',F:'11111/10000/10000/11110/10000/10000/10000',
 G:'01111/10000/10000/10111/10001/10001/01111',H:'10001/10001/10001/11111/10001/10001/10001',
 I:'11111/00100/00100/00100/00100/00100/11111',J:'00111/00010/00010/00010/10010/10010/01100',
 K:'10001/10010/10100/11000/10100/10010/10001',L:'10000/10000/10000/10000/10000/10000/11111',
 M:'10001/11011/10101/10101/10001/10001/10001',N:'10001/11001/10101/10011/10001/10001/10001',
 O:'01110/10001/10001/10001/10001/10001/01110',P:'11110/10001/10001/11110/10000/10000/10000',
 Q:'01110/10001/10001/10001/10101/10010/01101',R:'11110/10001/10001/11110/10100/10010/10001',
 S:'01111/10000/10000/01110/00001/00001/11110',T:'11111/00100/00100/00100/00100/00100/00100',
 U:'10001/10001/10001/10001/10001/10001/01110',V:'10001/10001/10001/10001/10001/01010/00100',
 W:'10001/10001/10001/10101/10101/11011/10001',X:'10001/10001/01010/00100/01010/10001/10001',
 Y:'10001/10001/01010/00100/00100/00100/00100',Z:'11111/00001/00010/00100/01000/10000/11111',
 0:'01110/10001/10011/10101/11001/10001/01110',1:'00100/01100/00100/00100/00100/00100/01110',
 2:'01110/10001/00001/00010/00100/01000/11111',3:'11110/00001/00001/01110/00001/00001/11110',
 4:'00010/00110/01010/10010/11111/00010/00010',5:'11111/10000/10000/11110/00001/00001/11110',
 6:'01110/10000/10000/11110/10001/10001/01110',7:'11111/00001/00010/00100/01000/01000/01000',
 8:'01110/10001/10001/01110/10001/10001/01110',9:'01110/10001/10001/01111/00001/00001/01110',
 '>':'10000/01000/00100/00010/00100/01000/10000','<':'00001/00010/00100/01000/00100/00010/00001',
 '/':'00001/00001/00010/00100/01000/10000/10000','-':'00000/00000/00000/11111/00000/00000/00000',
 '.':'00000/00000/00000/00000/00000/00110/00110'
};
const font=Object.fromEntries(Object.entries(glyphs).map(([letter,rows])=>[letter,rows.split('/')]));
export const MENU_ACTION = Object.freeze({x:80,y:194,width:224,height:34});
export function menuFor(game,kind='ready') {
  const end=game.state==='won'||game.state==='lost',paused=kind==='pause'&&!end;
  return {
    title:end?(game.state==='won'?'MISSION COMPLETE':'GAME OVER'):paused?'PAUSED':game.mode==='invaders'?'STARWARD':'SUNSKIMMER',
    detail:end?`SCORE ${String(game.score).padStart(7,'0')} / ${game.kills} TARGETS`:paused?'HOLDING YOUR POSITION':game.mode==='invaders'?'THREE WAVES. ONE COLONY.':'THREE SECTORS. ONE CARRIER.',
    subtitle:end?(game.state==='won'?'A LITTLE PEACE AT LAST':'THE STARS WILL WAIT'):paused?'YOUR MISSION CAN WAIT':game.mode==='invaders'?'GUARD THE LAST LIGHTS ON THE MOON':'FLY BEYOND THE EDGE OF NIGHT',
    action:end?'PLAY AGAIN':paused?'RESUME GAME':'LAUNCH GAME',focused:false
  };
}
function pixels(ctx,value,y,color,scale=1,offset=0) {
  const line=value.toUpperCase(),left=Math.round((384-(line.length*6-1)*scale)/2)+offset;
  ctx.fillStyle=color;
  [...line].forEach((letter,i)=>font[letter]?.forEach((row,j)=>[...row].forEach((pixel,k)=>{if(pixel==='1')ctx.fillRect(left+(i*6+k)*scale,y+j*scale,scale,scale);})));
}
function line(ctx,value,y,color,scale=1){pixels(ctx,value,y+1,'#020816',scale,1);pixels(ctx,value,y,color,scale);}
export function paintMenu(ctx,menu,palette) {
  if(!menu)return;
  ctx.save();
  const shade=ctx.createLinearGradient(0,126,0,244);shade.addColorStop(0,'#04091700');shade.addColorStop(.3,'#040917d9');shade.addColorStop(1,'#040917f2');
  ctx.fillStyle=shade;ctx.fillRect(0,126,384,118);
  line(ctx,menu.title,145,palette.hot,2);
  line(ctx,menu.detail,171,palette.accent);
  line(ctx,menu.subtitle,184,'#c1d1d7');
  line(ctx,'> '+menu.action+' <',204,menu.focused?'#ffffff':palette.accent,2);
  if(menu.focused){ctx.fillStyle=palette.hot;ctx.fillRect(112,222,160,1);}
  line(ctx,'ENTER / SPACE / TAP TO CONTINUE',233,palette.hot);
  ctx.restore();
}
