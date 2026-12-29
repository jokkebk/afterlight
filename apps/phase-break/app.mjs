import {createDisplay} from '../../lib/crt/index.mjs';
import {createGame, step, WIDTH, HEIGHT, HZ} from './game.mjs';
import {paint, COLORS} from './paint.mjs';

const $ = id => document.getElementById(id);
const ctx = $('native').getContext('2d', {willReadFrequently: true});
let game = createGame(), display, displayIndex = 0, running = false, started = false;
let raf = 0, last = null, accumulator = 0, pendingActions = 0, target;
let audio, frames = 0, prepareTotal = 0, submissionTotal = 0;
const keys = new Set();
// A replay contains game inputs only. Display settings cannot affect the rules.
let replay = [];

function status(message) { $('status').textContent = message; }
function packet() {
  return {data: ctx.getImageData(0, 0, WIDTH, HEIGHT).data, format: 'rgba8-srgb',
    timestamp: displayIndex / HZ, duration: 1 / HZ};
}
function submit() { display.submit(packet()); displayIndex++; }
function updatePhase() {
  // Keep the touch target stable between pointerdown and its synthesized click.
  if ($('phase').dataset.phase === String(game.phase)) return;
  $('phase').dataset.phase = String(game.phase);
  $('phase').innerHTML = (game.phase ? '+ Amber' : '− Cyan') + '<span>Switch polarity</span>';
  $('phase').style.color = COLORS[game.phase];
  $('phase').setAttribute('aria-label', (game.phase ? 'Amber' : 'Cyan') + ' polarity. Switch polarity.');
}
function fallback(message) {
  display?.dispose(); display = null;
  $('arena').classList.remove('crt-active');
  $('output').value = 'native'; $('display-label').textContent = 'CLEAN / RGB';
  status(message);
}
function configureDisplay() {
  display?.dispose(); display = null; displayIndex = 0;
  $('arena').classList.remove('crt-active');
  paint(ctx, game);
  if ($('output').value === 'native') { $('display-label').textContent = 'CLEAN / RGB'; return; }
  try {
    display = createDisplay($('crt'), {width: WIDTH, height: HEIGHT, outputWidth: WIDTH * +$('quality').value,
      outputHeight: HEIGHT * +$('quality').value, sourceHz: HZ, persistence: +$('decay').value});
    // Settle the held menu image; simulation and replay do not advance here.
    for (let i = 0; i < 12; i++) submit();
    display.draw();
    $('arena').classList.add('crt-active'); $('display-label').textContent = 'PHOSPHOR / RGB';
  } catch (error) { fallback('Clean pixels enabled: ' + error.message); }
}

function sound(events) {
  if (!$('sound').checked || !audio || audio.state !== 'running') return;
  const pitches = {break: 620 + game.chain * 65, blocked: 110, paddle: 260, shift: game.phase ? 440 : 330, miss: 75, launch: 520, clear: 880};
  for (const event of events.slice(0, 3)) {
    if (!pitches[event]) continue;
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    oscillator.type = 'triangle'; oscillator.frequency.setValueAtTime(pitches[event], audio.currentTime);
    gain.gain.setValueAtTime(.035, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .1);
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(audio.currentTime + .12);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }
}
function unlockAudio() {
  if (!$('sound').checked) return;
  try { audio ??= new AudioContext(); audio.resume().catch(() => {}); } catch { status('Audio unavailable. The game is still playable.'); }
}
function showOverlay(kind) {
  const copy = {
    pause: ['TAKE A BREATHER', 'The rally can wait.', 'Your game is right where you left it.', 'Resume game', 'P or Escape to resume'],
    ready: ['KEEP THE RALLY GOING', 'Another chance.', `${game.lives} ${game.lives === 1 ? 'life' : 'lives'} left. Find your angle and send it.`, 'Launch ball', 'Space or tap to launch'],
    clear: ['SECTOR COMPLETE', 'A clean break.', `Score ${game.score.toLocaleString()}. A new pattern is waiting.`, 'Next sector', 'Space or tap to continue'],
    won: ['ALL THREE SECTORS CLEAR', 'Beautifully broken.', `Final score ${game.score.toLocaleString()} · Best chain ${game.bestChain}`, 'Play again', 'One more round?'],
    lost: ['END OF TRANSMISSION', 'One more try?', `Score ${game.score.toLocaleString()} · Best chain ${game.bestChain}`, 'Play again', 'Every rally is a fresh start']
  }[kind];
  if (copy) {
    $('overlay-kicker').textContent = copy[0]; $('overlay-title').textContent = copy[1];
    $('overlay-copy').textContent = copy[2]; $('start').innerHTML = copy[3] + ' <span>↗</span>';
    $('overlay-hint').textContent = copy[4];
  }
  $('overlay').hidden = false;
}
function stop(kind = 'pause', message = '') {
  running = false; cancelAnimationFrame(raf); last = null; accumulator = 0;
  keys.clear(); target = undefined; pendingActions = 0;
  $('pause').textContent = 'Resume'; $('pause').disabled = game.state !== 'playing';
  showOverlay(kind);
  if (message) status(message);
}
function start() {
  unlockAudio();
  if (running) return;
  if (game.state === 'lost' || game.state === 'won') newGame();
  if (game.state === 'ready' || game.state === 'level-clear') pendingActions++;
  running = true; started = true; last = performance.now(); accumulator = 0;
  $('overlay').hidden = true; $('pause').disabled = false; $('pause').textContent = 'Pause';
  $('arena').focus({preventScroll: true});
  raf = requestAnimationFrame(tick);
}
function newGame() {
  running = false; cancelAnimationFrame(raf); keys.clear(); pendingActions = 0; target = undefined;
  game = createGame(); replay = []; frames = 0; prepareTotal = 0; submissionTotal = 0;
  configureDisplay(); updatePhase();
}
function tick(now) {
  if (!running) return;
  if (last === null) last = now;
  const elapsed = (now - last) / 1000; last = now;
  if (elapsed > .2) { stop('pause', 'Paused after a browser stall. Resume when ready.'); return; }
  accumulator += elapsed;
  if (accumulator > 4 / HZ) { stop('pause', 'Paused to avoid skipping simulation steps. Try Clean pixels or lower detail.'); return; }
  let changed = false;
  while (accumulator >= 1 / HZ && running) {
    const began = performance.now();
    const input = {axis: +(keys.has('ArrowRight') || keys.has('KeyD')) - +(keys.has('ArrowLeft') || keys.has('KeyA')),
      ...(target === undefined ? {} : {target}), action: pendingActions > 0};
    if (pendingActions) pendingActions--;
    // Bounded to two hours; gameplay continues if the recording is full.
    if (replay.length < HZ * 7200) replay.push(input);
    step(game, input); paint(ctx, game); sound(game.events);
    prepareTotal += performance.now() - began;
    if (display) {
      const beganSubmit = performance.now();
      try { submit(); } catch (error) { fallback(error.message); }
      submissionTotal += performance.now() - beganSubmit;
    }
    frames++; accumulator -= 1 / HZ; changed = true;
    if (game.state !== 'playing' && game.state !== 'ready') stop(game.state === 'level-clear' ? 'clear' : game.state);
    else if (game.state === 'ready') stop('ready');
  }
  if (changed) {
    if (display) {
      const before = performance.now();
      try { display.draw(); } catch (error) { fallback(error.message); }
      submissionTotal += performance.now() - before;
    }
    updatePhase();
  }
  if (running) raf = requestAnimationFrame(tick);
}

function act() { if (!running) start(); else { unlockAudio(); pendingActions = Math.min(8, pendingActions + 1); } }
$('start').onclick = start;
$('phase').onclick = act;
$('pause').onclick = () => running ? stop() : start();
$('restart').onclick = () => { newGame(); start(); };
for (const id of ['output', 'decay', 'quality']) $(id).onchange = () => { if (running) stop(); configureDisplay(); };
$('frame').onchange = () => document.body.classList.toggle('no-surround', !$('frame').checked);
$('sound').onchange = unlockAudio;
$('settings').addEventListener('toggle', () => { if ($('settings').open && running) stop(); });
document.addEventListener('keydown', event => {
  if (event.target.closest('select,input,summary') || event.metaKey || event.ctrlKey || event.altKey) return;
  if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(event.code)) {
    if (!running) return;
    event.preventDefault(); target = undefined; keys.add(event.code);
  } else if (event.code === 'Space') {
    // Preserve native activation of focused buttons.
    if (event.target.closest('button')) return;
    event.preventDefault(); if (!event.repeat) act();
  } else if (['KeyP', 'Escape'].includes(event.code) && started && !event.repeat) {
    event.preventDefault(); if (running) stop(); else if (game.state === 'playing') start();
  }
});
document.addEventListener('keyup', event => keys.delete(event.code));
$('arena').addEventListener('pointermove', event => {
  if (!running) return;
  const box = $('arena').getBoundingClientRect();
  target = (event.clientX - box.left) / box.width * WIDTH;
});
$('arena').addEventListener('pointerdown', event => {
  if (event.target.closest('button') || !running) return;
  $('arena').setPointerCapture(event.pointerId);
  $('arena').focus({preventScroll: true});
  const box = $('arena').getBoundingClientRect(); target = (event.clientX - box.left) / box.width * WIDTH;
});
window.addEventListener('blur', () => { keys.clear(); if (running) stop('pause', 'Paused while the game is out of focus.'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && running) stop(); });
$('crt').addEventListener('webglcontextlost', event => {
  event.preventDefault(); if (running) stop();
  fallback('Graphics context lost. Continue with Clean pixels; reload to restore CRT output.');
});
window.addEventListener('pagehide', () => { cancelAnimationFrame(raf); display?.dispose(); audio?.close(); });

// Explicit development harness, absent in the ordinary game URL.
if (new URLSearchParams(location.search).has('test')) {
  window.phaseBreakTest = {
    snapshot: () => structuredClone(game),
    replay: () => structuredClone(replay),
    metrics: () => ({frames, meanPreparationMs: frames ? prepareTotal / frames : null,
      meanCpuSubmissionMs: frames ? submissionTotal / frames : null,
      note: 'CPU work only, not GPU execution, input-to-photon latency or physical panel cadence.'}),
    state: () => ({running, output: $('output').value, displayIndex}),
    load: state => { stop(); game = structuredClone(state); configureDisplay(); updatePhase(); },
    loseContext: () => $('crt').getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext()
  };
}
configureDisplay(); updatePhase();
