export const SCENES = ['ident','text','grid','gray','bars'];
export function paint(canvas,scene='ident') {
 const c=canvas.getContext('2d',{willReadFrequently:true});canvas.width=320;canvas.height=240;c.fillStyle='#111a18';c.fillRect(0,0,320,240);
 if(scene==='gray'){c.fillStyle='#888888';c.fillRect(0,0,320,240);return;}
 if(scene==='bars'){const colors=['#bfbfbf','#bfbf00','#00bfbf','#00bf00','#bf00bf','#bf0000','#0000bf'];colors.forEach((color,i)=>{c.fillStyle=color;c.fillRect(i*320/7,0,320/7+1,170);});for(let i=0;i<8;i++){c.fillStyle=`rgb(${i*32},${i*32},${i*32})`;c.fillRect(i*40,170,40,70);}return;}
 if(scene==='grid'){c.strokeStyle='#a5ba9e';c.lineWidth=1;for(let x=16;x<320;x+=24){c.beginPath();c.moveTo(x,.5);c.lineTo(x,240);c.stroke();}for(let y=12;y<240;y+=24){c.beginPath();c.moveTo(0,y+.5);c.lineTo(320,y+.5);c.stroke();}c.strokeStyle='#dddcc0';c.lineWidth=2;c.beginPath();c.arc(160,120,90,0,Math.PI*2);c.stroke();c.fillStyle='#dddcc0';c.fillRect(157,117,6,6);return;}
 if(scene==='text') {
  c.fillStyle='#91a891';c.font='9px monospace';c.fillText('ASTER / LATE SERVICE',24,28);c.fillText('CH. 073                         STEREO',24,218);
  c.fillStyle='#dddac0';c.font='italic 38px Georgia';c.fillText('After',24,82);c.fillText('hours.',24,122);
  c.font='10px monospace';['The room is quiet.','The picture never quite is.','','Stay a little longer.'].forEach((s,i)=>c.fillText(s,26,152+i*13));
  c.strokeStyle='#617964';c.beginPath();for(let y=34;y<194;y++){const x=267+17*Math.sin(y*.08)*Math.sin(y*.013);y===34?c.moveTo(x,y):c.lineTo(x,y);}c.stroke();return;
 }
 // Original station ident: engraved-looking registration grid and sunset disc.
 c.fillStyle='#29413a';c.fillRect(0,0,320,240);c.strokeStyle='#385348';c.lineWidth=.7;
 for(let x=0;x<320;x+=20){c.beginPath();c.moveTo(x+.5,0);c.lineTo(x+.5,240);c.stroke();}
 for(let y=0;y<240;y+=20){c.beginPath();c.moveTo(0,y+.5);c.lineTo(320,y+.5);c.stroke();}
 c.save();c.beginPath();c.arc(160,118,86,0,Math.PI*2);c.clip();c.fillStyle='#dfbd7e';c.fillRect(70,30,180,180);
 ['#d8a360','#c4824f','#a46042','#774836','#4d3930'].forEach((color,i)=>{c.fillStyle=color;c.fillRect(70,122+i*14,180,14);});
 c.fillStyle='#24352f';c.font='bold 77px Georgia';c.textAlign='center';c.fillText('73',159,119);c.restore();
 c.strokeStyle='#b6c4a3';c.lineWidth=1;c.beginPath();c.arc(160,118,91,0,Math.PI*2);c.stroke();
 c.fillStyle='#d7dfba';c.font='9px monospace';c.textAlign='left';c.fillText('ASTER',17,22);c.textAlign='right';c.fillText('VISION / SOUND',303,22);c.textAlign='center';c.font='8px monospace';c.fillText('A GOOD EVENING, EVERY EVENING.',160,226);
 for(const x of [27,293]){c.fillStyle='#b9c5a7';c.fillRect(x-7,118,14,1);c.fillRect(x,111,1,15);}
}
