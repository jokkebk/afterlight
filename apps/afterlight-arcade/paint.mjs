import {WIDTH as W, HEIGHT as H} from './game.mjs';
import {paintMenu} from './menu.mjs';
const sprites = [
 ['...22...22...','....22222....','..233333332..','.23323332332.','2333333333332','23.3333333.32','23.2.....2.32','...22...22...'],
 ['....22222....','..223333322..','.23333333332.','2332233322332','2333333333332','..233333332..','.22.22.22.22.','22.........22'],
 ['.....222.....','...2233322...','..233333332..','.23322332232.','2333333333332','..223333322..','...22...22...','..22.....22..']
];
function rect(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
function poly(c,color,points){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)));c.closePath();c.fill();}
function text(c,s,x,y,color,size=7,align='left'){c.fillStyle=color;c.font=`bold ${size}px monospace`;c.textAlign=align;c.fillText(s,x,y);}
function circle(c,color,x,y,r){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
function mountain(c,color,offset,base,height,period,seed){const points=[[-8,H]];for(let x=-8;x<=W+8;x+=4){const u=(x+offset)/period;points.push([x,base-(Math.sin(u+seed)*.5+Math.sin(u*2.7+seed)*.25+.4)*height]);}points.push([W+8,H]);poly(c,color,points);}
function background(c,g,p){
  const sky=c.createLinearGradient(0,20,0,220);p.sky.forEach((s,i)=>sky.addColorStop(i/2,s));c.fillStyle=sky;c.fillRect(0,0,W,H);
  // Quantized copper-like bands belong to the source artwork, not the CRT model.
  for(let y=26;y<220;y+=4)rect(c,'#080c2018',0,y,W,1);
  const time=g.mode==='flyer'?g.tick:0;
  for(let i=0;i<p.stars;i++){const x=((i*137.51-time*(.03+(i%3)*.03))%W+W)%W,y=27+(i*79.73)%145;rect(c,i%5===0?p.accent:'#bdc8dd',x,y,i%17===0?2:1,1);if(i%17===0)rect(c,'#d7def155',x,y-1,1,3);}
  const moonX=g.mode==='flyer'?285:302,moonY=g.mode==='flyer'?84:73,r=g.mode==='flyer'?34:37;
  circle(c,p.planet,moonX,moonY,r);
  c.save();c.beginPath();c.arc(moonX,moonY,r,0,7);c.clip();
  for(let i=0;i<13;i++)rect(c,i%2?'#ffffff15':'#1f1b3630',moonX-r,moonY-r+i*6,r*2,2+i%3);
  circle(c,p.sky[1],moonX-22,moonY-13,r-3);c.restore();
  if(g.mode==='invaders'){c.save();c.translate(moonX,moonY+4);c.rotate(-.32);c.strokeStyle=p.planet;c.lineWidth=2;c.beginPath();c.ellipse(0,0,55,9,0,0,Math.PI);c.stroke();c.restore();}
  mountain(c,p.terrain[0],time*.16,185,55,47,1);
  mountain(c,p.terrain[1],time*.34,211,53,34,3);
  // Angular rock faces and stepped highlights break up the distant silhouettes.
  for(let i=0;i<7;i++){const x=((i*83-time*.34)%581+581)%581-90,y=177+(i*19)%27;poly(c,p.terrain[0],[[x,y+31],[x+17,y-5],[x+29,y+8],[x+49,y+36]]);poly(c,p.terrain[2]+'66',[[x+17,y-5],[x+19,y+10],[x+27,y+19],[x+29,y+8]]);}
  if(g.mode==='flyer'){
    for(let i=0;i<9;i++){const x=((i*67-time*.46)%610+610)%610-90,h=20+(i*31)%62;rect(c,p.terrain[0],x,213-h,19,h);rect(c,p.terrain[2],x,213-h,2,h);rect(c,p.terrain[0],x-3,213-h,25,4);for(let j=0;j<5;j++){rect(c,p.planet,x+5,219-h+j*9,2,2);rect(c,p.terrain[1],x+11,218-h+j*9,5,3);}rect(c,p.terrain[1],x-5,205-h,29,3);rect(c,p.terrain[2],x+4,201-h,11,2);}
    mountain(c,p.terrain[0],time*.85,250,24,22,2);
    for(let i=0;i<20;i++){const x=((i*27-time*1.2)%540+540)%540;rect(c,p.terrain[2],x,238+(i*7)%13,13,1);}
  }else{
    for(let i=0;i<20;i++){const x=i*21,h=12+(i*17)%27;rect(c,'#101f36',x,239-h,18,h);rect(c,p.terrain[2],x,239-h,18,1);for(let j=0;j<3;j++)rect(c,i%3?p.accent:p.hot,x+4+j*4,244-h,1,2);}
    rect(c,p.terrain[0],0,239,W,17);rect(c,p.terrain[2],0,239,W,1);
    for(let i=0;i<25;i++){const x=i*16;poly(c,p.terrain[1],[[x,241],[x+5,241],[x+19,256],[x+12,256]]);}
  }
}
function invader(c,e,g,p){
  const sprite=sprites[e.row%3],x=Math.round(e.x-13),y=Math.round(e.y-8),frame=Math.floor(g.tick/25)%2;
  sprite.forEach((line,j)=>[...line].forEach((pixel,i)=>{if(pixel!=='.'){const color=pixel==='2'?p.enemy:(j<3?p.hot:p.accent);rect(c,'#0d102b',x+i*2+1,y+j*2+2,2,2);rect(c,color,x+i*2,y+j*2+(j>5&&frame?1:0),2,2);}}));
  rect(c,'#10192e',x+8,y+6,3,2);rect(c,'#10192e',x+16,y+6,3,2);
  if(e.hp>1)rect(c,p.hot,x+11,y-3,5,1);
}
function raider(c,e,g,p){
  const x=e.x,y=e.y;
  if(e.type==='turret'){poly(c,p.terrain[2],[[x-11,y+9],[x-9,y-5],[x+9,y-5],[x+13,y+9]]);rect(c,p.hot,x-12,y-9,15,4);rect(c,p.accent,x-4,y-4,7,6);return;}
  poly(c,'#171d38',[[x-16,y],[x+6,y-10],[x+15,y-8],[x+10,y],[x+15,y+8],[x+6,y+10]]);
  poly(c,p.enemy,[[x-16,y],[x+8,y-8],[x+4,y],[x+8,y+8]]);
  poly(c,p.hot,[[x-14,y],[x+5,y-3],[x+9,y],[x+5,y+3]]);
  rect(c,'#201933',x-3,y-2,7,4);rect(c,p.accent,x-2,y-2,4,2);rect(c,p.hot,x+10,y-1,4+g.tick%5,2);
}
function boss(c,e,g,p){
  const x=e.x,y=e.y;poly(c,'#10172d',[[x-40,y-16],[x-15,y-29],[x+37,y-21],[x+42,y+22],[x-14,y+29],[x-40,y+15]]);
  poly(c,p.terrain[2],[[x-36,y-14],[x-10,y-25],[x+32,y-17],[x+32,y+17],[x-10,y+25],[x-36,y+14]]);
  for(let i=-1;i<=1;i++){rect(c,p.enemy,x-22,y+i*15-3,50,5);rect(c,p.hot,x-35,y+i*15-2,20,3);}
  circle(c,'#15233b',x-6,y,13);circle(c,p.accent,x-6,y,8);circle(c,'#ffffff',x-8,y-2,3);
  for(let i=0;i<4;i++)rect(c,p.hot,x+35,y-17+i*10,8+g.tick%6,4);
  rect(c,'#152030',250,30,118,3);rect(c,p.enemy,250,30,118*e.hp/e.maxHp,3);text(c,'CARRIER',250,27,p.enemy,6);
}
function ship(c,g,p){
  const {x,y}=g.player;
  if(g.tick>0&&g.invulnerable&&g.tick%8<3)return;
  if(g.mode==='invaders'){
    poly(c,'#162644',[[x-15,y+8],[x-13,y],[x-5,y-3],[x-2,y-13],[x+2,y-13],[x+5,y-3],[x+13,y],[x+15,y+8]]);
    poly(c,p.accent,[[x-14,y+6],[x-11,y],[x-4,y],[x,y-12],[x+4,y],[x+11,y],[x+14,y+6]]);
    rect(c,'#ffffff',x-1,y-10,2,12);rect(c,p.hot,x-3,y+1,6,4);rect(c,p.terrain[1],x-11,y+5,22,3);
  }else{
    poly(c,p.hot,[[x-12,y-4],[x-25-g.tick%8,y],[x-12,y+4]]);poly(c,'#fff6d9',[[x-13,y-2],[x-22,y],[x-13,y+2]]);
    poly(c,'#15243d',[[x-16,y-5],[x-8,y-5],[x-6,y-13],[x+3,y-6],[x+18,y-2],[x+20,y+2],[x+2,y+6],[x-9,y+12],[x-6,y+4],[x-16,y+5]]);
    poly(c,p.accent,[[x-13,y-4],[x-6,y-4],[x-5,y-11],[x+4,y-4],[x+18,y],[x+1,y+4],[x-8,y+9],[x-5,y+2],[x-13,y+3]]);
    rect(c,'#edf8e7',x-9,y-2,25,2);poly(c,'#2e5079',[[x,y-4],[x+5,y-4],[x+10,y-1],[x,y-1]]);rect(c,p.hot,x-6,y+3,8,2);
  }
}
export function paint(c,g,p,menu=null){
  c.imageSmoothingEnabled=false;background(c,g,p);
  if(g.mode==='invaders')for(const b of g.shields)if(b.hp){rect(c,b.hp===2?p.terrain[2]:p.terrain[1],b.x-2,b.y-2,5,5);rect(c,p.accent,b.x-2,b.y-2,5,1);}
  for(const e of g.enemies)e.type==='boss'?boss(c,e,g,p):g.mode==='invaders'?invader(c,e,g,p):raider(c,e,g,p);
  for(const s of g.shots){rect(c,p.accent,s.x-(g.mode==='flyer'?8:1),s.y-3,g.mode==='flyer'?16:3,g.mode==='flyer'?3:9);rect(c,'#ffffff',s.x,s.y-2,g.mode==='flyer'?7:1,4);}
  for(const s of g.hostile){circle(c,p.enemy,s.x,s.y,3);rect(c,p.hot,s.x-1,s.y-1,2,2);}
  for(const b of g.pickups){rect(c,p.accent,b.x-5,b.y-5,10,10);rect(c,p.sky[0],b.x-4,b.y-4,8,8);text(c,'P',b.x,b.y+3,p.hot,8,'center');}
  ship(c,g,p);
  for(const b of g.particles){c.globalAlpha=Math.min(1,b.life/15);rect(c,b.hot?p.hot:p.accent,b.x,b.y,b.hot?3:1,b.hot?3:1);}c.globalAlpha=1;
  if(g.nova){c.strokeStyle=p.accent;c.lineWidth=2;c.beginPath();c.arc(g.player.x,g.player.y,(32-g.nova)*15,0,7);c.stroke();}
  rect(c,'#081426',0,0,W,20);rect(c,p.terrain[2],0,20,W,1);
  text(c,'1UP',10,13,p.accent);text(c,String(g.score).padStart(7,'0'),32,13,'#e2ecec',9);
  text(c,g.mode==='invaders'?`WAVE 0${g.wave} / 03`:g.bossSpawned?'CARRIER CONTACT':`SECTOR 0${g.wave}`,W/2,13,p.hot,7,'center');
  text(c,'HULL '+ '◆'.repeat(Math.max(0,g.lives)),W-10,13,p.accent,8,'right');
  rect(c,'#081426dd',0,246,W,10);text(c,`NOVA ${'♦'.repeat(g.novas)}   GUN ${'▰'.repeat(g.power)}`,10,253,p.hot,6);text(c,g.mode==='invaders'?'LUNAR DEFENSE DIVISION':'ALTITUDE / FREE FLIGHT',W-10,253,p.accent,6,'right');
  paintMenu(c,menu,p);
}
