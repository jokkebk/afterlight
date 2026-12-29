import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createGame, step, WIDTH, HEIGHT, HZ} from './game.mjs';

let count = 0;
function test(name, fn) { fn(); count++; console.log('✓', name); }
function shot(phase, speed = 150) {
  const game = createGame(); game.state = 'playing'; game.phase = phase;
  game.bricks = [{x: 100, y: 80, w: 27, h: 10, phase: 0, alive: true, flash: 0},
    {x: 230, y: 50, w: 27, h: 10, phase: 1, alive: true, flash: 0}];
  game.ball = {x: 113, y: 94, vx: 0, vy: -speed};
  return game;
}
test('serve, launch and polarity switch are distinct actions', () => {
  const game = createGame(); step(game, {target: 95});
  assert.equal(game.ball.x, 95); assert.equal(game.state, 'ready');
  step(game, {action: true}); assert.equal(game.state, 'playing'); assert.equal(game.phase, 0);
  step(game, {action: true}); assert.equal(game.phase, 1); assert.equal(game.switches, 1);
});
test('matching bricks break and score; opposite polarity rebounds intact', () => {
  const match = shot(0), opposite = shot(1); step(match); step(opposite);
  assert.equal(match.bricks[0].alive, false); assert.equal(match.score, 10); assert(match.ball.vy > 0);
  assert.equal(opposite.bricks[0].alive, true); assert.equal(opposite.score, 0); assert(opposite.ball.vy > 0);
});
test('swept collision catches a thin brick crossed within one tick', () => {
  const game = shot(0, 1800); step(game); assert.equal(game.bricks[0].alive, false); assert(game.ball.vy > 0);
});
test('switching immediately before contact changes the outcome', () => {
  const game = shot(1); step(game, {action: true}); assert.equal(game.bricks[0].alive, false);
});
test('paddle position controls outgoing angle and bounds', () => {
  const game = createGame(); game.state = 'playing';
  game.ball = {x: 174, y: 212, vx: 0, vy: 170}; step(game);
  assert(game.ball.vx > 0 && game.ball.vy < 0);
  step(game, {target: Infinity, axis: -100}); assert(Number.isFinite(game.paddle));
  step(game, {target: -100}); assert.equal(game.paddle, 32);
  step(game, {target: WIDTH + 100}); assert.equal(game.paddle, WIDTH - 32);
});
test('misses decrement one life, reseat the ball, then end the game', () => {
  const game = createGame();
  for (let i = 2; i >= 0; i--) {
    game.state = 'playing'; game.ball = {x: 30, y: HEIGHT + 4, vx: 0, vy: 150}; step(game);
    assert.equal(game.lives, i); assert.equal(game.state, i ? 'ready' : 'lost');
  }
  const snapshot = {...game, events: []}; step(game, {action: true}); assert.deepEqual(game, snapshot);
});
test('clearing a sector advances only on action; final clear wins', () => {
  const game = shot(0); game.bricks = [game.bricks[0]]; step(game); assert.equal(game.state, 'level-clear');
  step(game); assert.equal(game.level, 0);
  step(game, {action: true}); assert.equal(game.level, 1); assert.equal(game.state, 'ready'); assert(game.bricks.length > 0);
  const last = shot(0); last.level = 2; last.bricks = [last.bricks[0]]; step(last); assert.equal(last.state, 'won');
});
test('identical inputs replay the complete game state exactly', () => {
  const a = createGame(), b = createGame();
  for (let i = 0; i < HZ * 120; i++) {
    const input = {target: 160 + Math.sin(i / 53) * 90, action: i % 29 === 0};
    step(a, input); step(b, input);
    assert(Number.isFinite(a.ball.x + a.ball.y));
  }
  assert.deepEqual(a, b);
});
test('all three sectors are reachable in a continuous rules-only session', () => {
  const game = createGame();
  for (let i = 0; i < HZ * 1200 && !['won', 'lost'].includes(game.state); i++) {
    let phase = game.phase, nearest = Infinity;
    for (const brick of game.bricks.filter(b => b.alive)) {
      const dy = game.ball.vy < 0 ? brick.y + brick.h + 2.5 - game.ball.y : brick.y - 2.5 - game.ball.y;
      const time = dy / game.ball.vy, x = game.ball.x + game.ball.vx * time;
      if (time >= 0 && time < nearest && x > brick.x - 2.5 && x < brick.x + brick.w + 2.5) {
        nearest = time; phase = brick.phase;
      }
    }
    step(game, {target: game.ball.x + Math.sin(i / 80) * 14, action: game.state !== 'playing' || phase !== game.phase});
  }
  assert.equal(game.state, 'won'); assert.equal(game.level, 2); assert(game.score > 0);
});
for (const file of ['game.mjs', 'paint.mjs']) {
  const source = await readFile(new URL(file, import.meta.url), 'utf8');
  assert(!/from ['"].*(?:lib\/|experiments\/|crt)/.test(source), `${file} must not depend on display implementation`);
}
console.log(`${count} game groups and game/display dependency boundary passed.`);
