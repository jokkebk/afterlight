import assert from 'node:assert/strict';
import {createGame,step,formation} from './game.mjs';
import {readFileSync} from 'node:fs';
import {surfacePoint,sourcePoint,SAFE_MARGIN} from './cabinet.mjs';
import {checkEffects} from '../../lib/crt/effects-model.mjs';
import {PRESETS} from './presets.mjs';
import {checkOptions} from '../../lib/crt/frame.mjs';
let checks=0;
const test=(name,fn)=>{fn();checks++;console.log('PASS',name);};
for(const mode of ['invaders','flyer']){
  test(mode+': deterministic replay and finite, bounded state',()=>{const a=createGame(mode),b=createGame(mode);for(let i=0;i<4000;i++){const input={x:Math.sin(i/33),y:Math.cos(i/59),fire:true,nova:i===180};step(a,input);step(b,input);assert(Number.isFinite(a.player.x));assert(a.player.x>=12&&a.player.x<=372);assert(a.hostile.length<100);assert(a.particles.length<2000);}assert.deepEqual(a,b);});
  test(mode+': motion, shots and nova consumption',()=>{const g=createGame(mode),x=g.player.x;step(g,{x:1,fire:true});assert(g.player.x>x);assert(g.shots.length);const count=g.enemies.length;step(g,{nova:true});assert.equal(g.novas,2);assert(g.enemies.length<=count);assert(mode==='invaders'?g.score>0:g.enemies.every(e=>e.hp===1));});
  test(mode+': collision, invulnerability and final life',()=>{const g=createGame(mode);g.invulnerable=0;g.lives=1;g.hostile=[{...g.player,vx:0,vy:0},{...g.player,vx:0,vy:0}];step(g);assert.equal(g.state,'lost');assert.equal(g.lives,0);const copy=structuredClone(g);step(g,{fire:true});assert.deepEqual(g,copy);});
  test(mode+': pickups improve weapon',()=>{const g=createGame(mode);g.pickups=[{...g.player}];step(g);assert.equal(g.power,2);assert.equal(g.score,250);});
  test(mode+': all display presets satisfy the library contract',()=>{for(const p of PRESETS[mode]){checkOptions({width:384,height:256,...p});checkEffects({texture:p.texture,band:p.roll,speed:p.speed});}});
}
test('Invaders: barriers absorb shots and erode',()=>{const g=createGame();const b=g.shields[0];g.shots=[{x:b.x,y:b.y,vx:0,vy:0}];step(g);assert.equal(b.hp,1);assert.equal(g.shots.length,0);});
test('Invaders: three waves lead to victory',()=>{const g=createGame();for(let i=0;i<3;i++){g.enemies=[];step(g);}assert.equal(g.state,'won');assert.equal(g.wave,3);});
test('Invaders: edge contact descends; reaching colony loses',()=>{const g=createGame();g.enemies=[{x:368,y:200,hp:2,col:0,row:0}];step(g);assert.equal(g.direction,-1);assert.equal(g.enemies[0].y,209);g.enemies[0].y=214;step(g);assert.equal(g.state,'lost');});
test('Invaders: novas do not clear all three waves',()=>{const g=createGame();for(let i=0;i<4;i++)step(g,{nova:true});assert.equal(g.novas,0);assert.equal(g.state,'playing');});
test('Flyer: timed carrier arrival and destruction',()=>{const g=createGame('flyer');g.tick=2699;step(g);const boss=g.enemies.find(e=>e.type==='boss');assert(boss);boss.hp=1;g.shots=[{x:boss.x,y:boss.y,vx:0,vy:0}];step(g);assert.equal(g.state,'won');assert(g.score>=2500);});
test('Flyer: ship contact costs a life only once',()=>{const g=createGame('flyer');g.invulnerable=0;g.enemies=[{...g.player,type:'turret',hp:2}];g.player.y=212;g.enemies[0].y=212;step(g);assert.equal(g.lives,2);step(g);assert.equal(g.lives,2);});
test('No free damage during spawn protection',()=>{const g=createGame();g.hostile=[{...g.player,vx:0,vy:0}];step(g);assert.equal(g.lives,3);});
test('Cabinet input coordinates invert curved screen projection',()=>{for(const name of ['commodore-1702','ibm-5153']){const manifest=JSON.parse(readFileSync(new URL('../../lib/crt/cabinets/assets/'+name+'/manifest.json',import.meta.url)));for(const x of [.05,.5,.95])for(const y of [.05,.5,.95]){const screen=surfacePoint(SAFE_MARGIN+x*(1-2*SAFE_MARGIN),SAFE_MARGIN+y*(1-2*SAFE_MARGIN),manifest),source=sourcePoint(...screen,manifest);assert(Math.abs(source[0]-x)<1e-8);assert(Math.abs(source[1]-y)<1e-8);}}});
console.log(`${checks} game and preset checks passed.`);
