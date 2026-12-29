export const WIDTH = 384, HEIGHT = 256, HZ = 60;
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const hit = (a,b,rx,ry=rx) => Math.abs(a.x-b.x)<rx && Math.abs(a.y-b.y)<ry;
function random(g) { g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0; return g.seed/4294967296; }
export function formation(g) {
  g.enemies=[];
  for(let row=0;row<4;row++) for(let col=0;col<9;col++) g.enemies.push({x:52+col*32,y:51+row*23,row,col,hp:row===0?2:1,type:'invader'});
  g.direction=1;
}
export function createGame(mode='invaders') {
  if(!['invaders','flyer'].includes(mode)) throw Error('Unknown game');
  const g={mode,tick:0,seed:73491,state:'playing',score:0,lives:3,wave:1,novas:3,power:1,player:{x:mode==='invaders'?192:62,y:mode==='invaders'?226:133},shots:[],hostile:[],enemies:[],particles:[],pickups:[],events:[],cooldown:0,invulnerable:90,nova:0,bossSpawned:false,kills:0};
  if(mode==='invaders') formation(g);
  else for(let i=0;i<4;i++) g.enemies.push({x:260+i*40,y:85+Math.sin(i*1.6)*45,baseY:85,hp:2,type:'raider',phase:i*1.6});
  g.shields=Array.from({length:4},(_,s)=>Array.from({length:18},(_,i)=>({x:55+s*88+(i%6)*5,y:192+Math.floor(i/6)*5,hp:2}))).flat();
  return g;
}
function burst(g,x,y,big=false) {
  for(let i=0;i<(big?35:12);i++) {const angle=random(g)*Math.PI*2,speed=15+random(g)*(big?130:75);g.particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:20+Math.floor(random(g)*25),max:45,hot:i%3===0});}
}
function damage(g) {
  if(g.invulnerable) return;
  g.lives--;g.invulnerable=120;g.power=Math.max(1,g.power-1);burst(g,g.player.x,g.player.y,true);g.events.push('hurt');
  if(g.lives<=0)g.state='lost';
}
function destroy(g,e) {
  g.score+=e.type==='boss'?2500:100+(e.row||0)*25;g.kills++;burst(g,e.x,e.y,e.type==='boss');g.events.push('hit');
  if(g.kills%8===0)g.pickups.push({x:e.x,y:e.y});
  if(e.type==='boss')g.state='won';
}
export function step(g,input={}) {
  if(g.state!=='playing')return;
  g.tick++;g.events=[];g.cooldown=Math.max(0,g.cooldown-1);g.invulnerable=Math.max(0,g.invulnerable-1);g.nova=Math.max(0,g.nova-1);
  const p=g.player;
  p.x=clamp(input.targetX??p.x+(input.x||0)*2.8,12,WIDTH-12);
  if(g.mode==='flyer')p.y=clamp(input.targetY??p.y+(input.y||0)*2.8,33,HEIGHT-34);
  if(input.fire&&!g.cooldown) {
    g.cooldown=g.power>1?9:13;g.events.push('fire');
    const count=g.power===3?3:1;
    for(let i=0;i<count;i++)g.shots.push({x:p.x+(g.mode==='flyer'?12:0),y:p.y-(g.mode==='invaders'?10:0),vx:g.mode==='flyer'?310:(i-1)*(count===3?45:0),vy:g.mode==='invaders'?-290:(i-1)*(count===3?45:0)});
  }
  if(input.nova&&g.novas>0) {g.novas--;g.nova=32;g.hostile=[];g.events.push('nova');for(const e of g.enemies){e.hp-=e.type==='boss'?12:1;if(e.hp<=0)destroy(g,e);}g.enemies=g.enemies.filter(e=>e.hp>0);}
  if(g.mode==='invaders') {
    const speed=(10+(36-g.enemies.length)*.6+g.wave*4)/HZ;
    if(g.enemies.some(e=>e.x+g.direction*speed<17||e.x+g.direction*speed>WIDTH-17)){g.direction*=-1;for(const e of g.enemies)e.y+=9;}
    for(const e of g.enemies)e.x+=g.direction*speed;
    if(g.tick%Math.max(18,55-g.wave*8)===0&&g.enemies.length) {const col=Math.floor(random(g)*9),column=g.enemies.filter(e=>e.col===col);const e=column.sort((a,b)=>b.y-a.y)[0];if(e)g.hostile.push({x:e.x,y:e.y+10,vx:0,vy:90+g.wave*13});}
    if(g.enemies.some(e=>e.y>213)){g.lives=0;g.state='lost';}
  } else {
    g.wave=Math.min(3,1+Math.floor(g.tick/900));
    if(g.tick%100===0&&g.tick<2700){const y=48+random(g)*140;g.enemies.push({x:WIDTH+20,y,baseY:y,phase:random(g)*6,hp:2+Math.floor(g.wave/2),type:g.tick%300===0?'turret':'raider'});}
    if(g.tick>=2700&&!g.bossSpawned){g.bossSpawned=true;g.enemies.push({x:WIDTH+50,y:120,hp:90,maxHp:90,type:'boss'});g.events.push('boss');}
    for(const e of g.enemies){
      if(e.type==='boss'){e.x=Math.max(310,e.x-.6);e.y=126+Math.sin(g.tick*.017)*57;if(g.tick%55===0)for(let i=-1;i<=1;i++)g.hostile.push({x:e.x-30,y:e.y,vx:-145,vy:i*45});}
      else {e.x-=e.type==='turret'?.8:1.25+g.wave*.15;e.y=e.type==='turret'?212:e.baseY+Math.sin(g.tick*.035+e.phase)*22;if(g.tick%115===0){const a=Math.atan2(p.y-e.y,p.x-e.x);g.hostile.push({x:e.x,y:e.y,vx:Math.cos(a)*115,vy:Math.sin(a)*115});}}
      if(hit(p,e,e.type==='boss'?35:15,e.type==='boss'?27:12))damage(g);
    }
    g.enemies=g.enemies.filter(e=>e.x>-45);
  }
  for(const s of g.shots){
    s.x+=s.vx/HZ;s.y+=s.vy/HZ;
    for(const e of g.enemies)if(e.hp>0&&!s.dead&&hit(s,e,e.type==='boss'?33:12,e.type==='boss'?25:9)){e.hp--;s.dead=true;if(e.hp<=0)destroy(g,e);}
  }
  g.enemies=g.enemies.filter(e=>e.hp>0);
  for(const s of g.hostile){s.x+=s.vx/HZ;s.y+=s.vy/HZ;if(hit(s,p,9,8)){s.dead=true;damage(g);}}
  if(g.mode==='invaders')for(const s of [...g.shots,...g.hostile])for(const b of g.shields)if(b.hp>0&&!s.dead&&hit(s,b,4)){b.hp--;s.dead=true;break;}
  const visible=s=>!s.dead&&s.x>-20&&s.x<WIDTH+20&&s.y>20&&s.y<HEIGHT;
  g.shots=g.shots.filter(visible);g.hostile=g.hostile.filter(visible);
  for(const b of g.pickups){if(g.mode==='invaders')b.y+=.8;else b.x-=1.2;if(hit(b,p,15)){b.dead=true;g.power=Math.min(3,g.power+1);g.score+=250;g.events.push('power');}}
  g.pickups=g.pickups.filter(b=>!b.dead&&b.x>-10&&b.y<HEIGHT);
  for(const b of g.particles){b.x+=b.vx/HZ;b.y+=b.vy/HZ;b.vy+=1;b.life--;}
  g.particles=g.particles.filter(b=>b.life>0);
  if(g.mode==='invaders'&&!g.enemies.length&&g.state==='playing'){if(g.wave===3)g.state='won';else {g.wave++;formation(g);g.hostile=[];g.invulnerable=90;g.score+=500;g.events.push('wave');}}
  return g;
}
