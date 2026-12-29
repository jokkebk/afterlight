import {WIDTH, HEIGHT, LEVELS} from './game.mjs';
export const COLORS = ['#68ead7', '#ffbb6b'];

export function paint(ctx, game) {
  ctx.fillStyle = '#060d13'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textBaseline = 'top';
  ctx.font = '9px monospace';
  ctx.fillStyle = '#779099'; ctx.fillText('SCORE', 13, 10); ctx.fillText('SECTOR', 139, 10); ctx.fillText('LIVES', 258, 10);
  ctx.fillStyle = '#ddede6'; ctx.fillText(String(game.score).padStart(5, '0'), 48, 10); ctx.fillText('0' + (game.level + 1), 181, 10);
  ctx.fillStyle = COLORS[game.phase];
  for (let i = 0; i < game.lives; i++) ctx.fillRect(290 + i * 6, 12, 3, 4);
  ctx.fillStyle = '#20343c'; ctx.fillRect(10, 27, 300, 1);
  ctx.fillStyle = '#12242d'; ctx.fillRect(9, 30, 1, 196); ctx.fillRect(310, 30, 1, 196);
  for (const brick of game.bricks) {
    if (!brick.alive) continue;
    ctx.fillStyle = brick.flash > 0 ? '#edf8ee' : COLORS[brick.phase];
    ctx.fillRect(brick.x, brick.y, brick.w, brick.h);
    ctx.fillStyle = brick.phase === 0 ? '#236566' : '#80542d';
    ctx.fillRect(brick.x, brick.y + brick.h - 2, brick.w, 2);
    // Different marks preserve polarity information without relying only on hue.
    ctx.fillRect(brick.x + 11, brick.y + 3, 5, 1);
    if (brick.phase) ctx.fillRect(brick.x + 13, brick.y + 1, 1, 5);
  }
  for (const p of game.particles) {
    ctx.globalAlpha = p.life / .45; ctx.fillStyle = COLORS[p.phase]; ctx.fillRect(p.x, p.y, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#355461'; ctx.fillRect(game.paddle - 23, 218, 46, 5);
  ctx.fillStyle = COLORS[game.phase]; ctx.fillRect(game.paddle - 21, 216, 42, 4);
  ctx.fillStyle = '#effcf2'; ctx.fillRect(game.paddle - 14, 216, 28, 1);
  ctx.fillStyle = COLORS[game.phase]; ctx.beginPath(); ctx.arc(game.ball.x, game.ball.y, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(game.ball.x - 1, game.ball.y - 1, 2, 2);
  ctx.font = '8px monospace'; ctx.fillStyle = '#779099';
  ctx.fillText(game.phase === 0 ? '− ION / CYAN' : '+ HEAT / AMBER', 13, 231);
  const right = game.chain > 1 ? 'CHAIN ×' + Math.min(5, game.chain) : LEVELS[game.level].toUpperCase();
  ctx.textAlign = 'right'; ctx.fillText(right, 307, 231); ctx.textAlign = 'left';
}
