// Game rules only: no DOM, rendering, clock or CRT imports. Coordinates are pixels.
export const WIDTH = 320, HEIGHT = 240, HZ = 60;
export const LEVELS = ['First contact', 'Cross current', 'Split decision'];
const RADIUS = 2.5, PADDLE_Y = 216, PADDLE_WIDTH = 42;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function bricksFor(level) {
  const bricks = [];
  for (let row = 0; row < 5; row++) for (let col = 0; col < 10; col++) {
    if (level === 1 && (row + col) % 4 === 0) continue;
    const phase = level === 0 ? row % 2 : level === 1 ? col % 2 : (row + col) % 2;
    bricks.push({x: 16 + col * 29, y: 44 + row * 13, w: 27, h: 10, phase, alive: true, flash: 0});
  }
  return bricks;
}

export function createGame() {
  return {tick: 0, state: 'ready', level: 0, score: 0, lives: 3, phase: 0,
    chain: 0, bestChain: 0, paddle: WIDTH / 2, ball: {x: WIDTH / 2, y: PADDLE_Y - 5, vx: 0, vy: 0},
    bricks: bricksFor(0), particles: [], events: [], switches: 0};
}

function burst(game, x, y, phase) {
  // Deterministic particles keep a recorded input sequence visually reproducible.
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + game.tick * .7;
    game.particles.push({x, y, vx: Math.cos(angle) * (25 + i * 3), vy: Math.sin(angle) * 38, life: .45, phase});
  }
}

function serve(game) {
  game.state = 'ready';
  game.chain = 0;
  Object.assign(game.ball, {x: game.paddle, y: PADDLE_Y - 5, vx: 0, vy: 0});
}

// Sweep a point against an expanded rectangle; earliest impact prevents tunneling.
function sweep(ball, rect, dt) {
  let near = -Infinity, far = Infinity, nx = 0, ny = 0;
  for (const [axis, velocity, low, high] of [
    ['x', 'vx', rect.x - RADIUS, rect.x + rect.w + RADIUS],
    ['y', 'vy', rect.y - RADIUS, rect.y + rect.h + RADIUS]
  ]) {
    const v = ball[velocity], p = ball[axis];
    if (Math.abs(v) < 1e-10) { if (p < low || p > high) return null; continue; }
    const t1 = (low - p) / v, t2 = (high - p) / v;
    const start = Math.min(t1, t2), end = Math.max(t1, t2);
    if (start > near) { near = start; nx = axis === 'x' ? -Math.sign(v) : 0; ny = axis === 'y' ? -Math.sign(v) : 0; }
    far = Math.min(far, end);
    if (near > far) return null;
  }
  return near >= -1e-8 && near <= dt && far >= 0 ? {time: Math.max(0, near), nx, ny} : null;
}

function advanceBall(game, dt) {
  const b = game.ball;
  let left = dt;
  for (let collisions = 0; left > 1e-8 && collisions < 12; collisions++) {
    let hit = {time: left + 1};
    const consider = (candidate, kind, brick) => {
      if (candidate && candidate.time >= -1e-8 && candidate.time < hit.time) hit = {...candidate, kind, brick};
    };
    if (b.vx < 0) consider({time: (10 + RADIUS - b.x) / b.vx, nx: 1, ny: 0}, 'wall');
    if (b.vx > 0) consider({time: (WIDTH - 10 - RADIUS - b.x) / b.vx, nx: -1, ny: 0}, 'wall');
    if (b.vy < 0) consider({time: (30 + RADIUS - b.y) / b.vy, nx: 0, ny: 1}, 'wall');
    if (b.vy > 0) consider(sweep(b, {x: game.paddle - PADDLE_WIDTH / 2, y: PADDLE_Y, w: PADDLE_WIDTH, h: 5}, left), 'paddle');
    for (const brick of game.bricks) if (brick.alive) consider(sweep(b, brick, left), 'brick', brick);
    if (hit.time > left) { b.x += b.vx * left; b.y += b.vy * left; break; }
    b.x += b.vx * hit.time; b.y += b.vy * hit.time; left -= hit.time;
    if (hit.kind === 'paddle') {
      const offset = clamp((b.x - game.paddle) / (PADDLE_WIDTH / 2), -.95, .95);
      const speed = Math.min(225, Math.hypot(b.vx, b.vy) + 2);
      const angle = offset * 1.02;
      b.vx = Math.sin(angle) * speed;
      // A tiny minimum angle prevents a perfectly vertical endless corridor.
      if (Math.abs(b.vx) < 16) b.vx = 16 * (offset < 0 ? -1 : 1);
      b.vy = -Math.sqrt(speed * speed - b.vx * b.vx);
      b.y = PADDLE_Y - RADIUS - .01;
      game.chain = 0;
      game.events.push('paddle');
    } else {
      if (hit.nx) b.vx = -b.vx;
      if (hit.ny) b.vy = -b.vy;
      b.x += hit.nx * .01; b.y += hit.ny * .01;
      if (hit.kind === 'brick') {
        const brick = hit.brick;
        if (brick.phase === game.phase) {
          brick.alive = false;
          game.chain++;
          game.bestChain = Math.max(game.bestChain, game.chain);
          game.score += 10 * Math.min(5, game.chain);
          burst(game, brick.x + brick.w / 2, brick.y + brick.h / 2, brick.phase);
          game.events.push('break');
        } else {
          brick.flash = .2;
          game.chain = 0;
          game.events.push('blocked');
        }
      }
    }
  }
  if (b.y > HEIGHT + RADIUS) {
    game.lives--;
    game.events.push('miss');
    serve(game);
    if (game.lives === 0) game.state = 'lost';
  } else if (game.bricks.every(brick => !brick.alive)) {
    game.events.push('clear');
    if (game.level === LEVELS.length - 1) game.state = 'won';
    else game.state = 'level-clear';
  }
}

/** One fixed simulation tick. An action is an edge, not a held button. */
export function step(game, input = {}) {
  game.events = [];
  if (game.state === 'lost' || game.state === 'won') return;
  game.tick++;
  const dt = 1 / HZ;
  const axis = Number.isFinite(input.axis) ? clamp(input.axis, -1, 1) : 0;
  game.paddle = clamp(Number.isFinite(input.target) ? input.target : game.paddle + axis * 245 * dt, 32, WIDTH - 32);
  for (const brick of game.bricks) brick.flash = Math.max(0, brick.flash - dt);
  game.particles = game.particles.filter(p => {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 65 * dt;
    return p.life > 0;
  });
  if (game.state === 'level-clear') {
    if (input.action) { game.level++; game.bricks = bricksFor(game.level); serve(game); }
    return;
  }
  if (game.state === 'ready') {
    game.ball.x = game.paddle;
    if (input.action) {
      game.state = 'playing';
      game.ball.vx = (game.level % 2 ? -1 : 1) * 52;
      game.ball.vy = -(135 + game.level * 14);
      game.events.push('launch');
    }
  } else if (input.action) {
    game.phase = 1 - game.phase;
    game.switches++;
    game.events.push('shift');
  }
  if (game.state === 'playing') advanceBall(game, dt);
}
