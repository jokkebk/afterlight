// Run with Playwright installed, or point PLAYWRIGHT_MODULE at its entry point.
import assert from 'node:assert/strict';
import {mkdir, writeFile, readFile, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createGame, step} from '../apps/phase-break/game.mjs';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.CRT_BASE_URL || 'http://127.0.0.1:8770';
const suite = process.argv[2] || 'game';
const output = new URL('../apps/phase-break/results/', import.meta.url);
await mkdir(output, {recursive: true});
const browser = await chromium.launch({headless: true});
const errors = [], checks = [];
const page = await browser.newPage({viewport: {width: 1440, height: 1000}, deviceScaleFactor: 1});
page.on('pageerror', error => errors.push(error.message));
const check = (name, value) => { assert(value, name); checks.push(name); console.log('PASS', name); };
const report = {created: new Date().toISOString(), suite, browser: browser.version(), checks, errors, physicalCalibration: false};
async function hashes(folder) {
  const values = {};
  for (const entry of await readdir(new URL(folder, import.meta.url), {withFileTypes: true})) {
    if (entry.name === 'results') continue;
    const relative = folder + entry.name;
    if (entry.isDirectory()) Object.assign(values, await hashes(relative + '/'));
    else if (/\.(mjs|css|html)$/.test(entry.name)) values[relative.replace('../', '')] = createHash('sha256').update(await readFile(new URL(relative, import.meta.url))).digest('hex');
  }
  return values;
}
try {
  if (suite === 'game') {
    await page.clock.install({time: new Date('2026-09-09T12:00:00Z')});
    await page.clock.pauseAt(new Date('2026-09-09T12:00:01Z'));
    await page.goto(base + '/apps/phase-break/?test');
    await page.waitForFunction(() => window.phaseBreakTest);
    check('CRT initializes through public library', await page.evaluate(() => phaseBreakTest.state().output === 'crt'));
    await page.screenshot({path: new URL('desktop.png', output).pathname, fullPage: true});
    await page.locator('#start').click(); await page.clock.runFor(150);
    check('Start launches the ball', await page.evaluate(() => phaseBreakTest.snapshot().state === 'playing'));
    const startX = await page.evaluate(() => phaseBreakTest.snapshot().paddle);
    await page.keyboard.down('ArrowRight'); await page.clock.runFor(100); await page.keyboard.up('ArrowRight');
    check('Arrow keys move paddle', await page.evaluate(x => phaseBreakTest.snapshot().paddle > x, startX));
    await page.keyboard.press('Space'); await page.clock.runFor(40);
    check('Space switches polarity', await page.evaluate(() => phaseBreakTest.snapshot().phase === 1));
    await page.locator('#phase').click(); await page.clock.runFor(40);
    check('Touch/click polarity control works', await page.evaluate(() => phaseBreakTest.snapshot().phase === 0));
    await page.screenshot({path: new URL('playing.png', output).pathname, fullPage: true});
    await page.keyboard.press('KeyP');
    const paused = await page.evaluate(() => phaseBreakTest.snapshot());
    await page.clock.runFor(1000);
    check('Pause freezes simulation exactly', await page.evaluate(tick => phaseBreakTest.snapshot().tick === tick && !phaseBreakTest.state().running, paused.tick));
    // Reproduce the played input history independently in Node, without any CRT code.
    const recorded = await page.evaluate(() => phaseBreakTest.replay());
    const replayed = createGame(); recorded.forEach(input => step(replayed, input));
    assert.deepEqual(replayed, paused); check('Browser session replays exactly without renderer', true);
    await page.keyboard.press('KeyP'); await page.clock.runFor(50);
    check('Resume continues simulation', await page.evaluate(tick => phaseBreakTest.snapshot().tick > tick, paused.tick));
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    check('Focus loss pauses', await page.evaluate(() => !phaseBreakTest.state().running));
    await page.locator('#start').click(); await page.clock.runFor(40); await page.clock.fastForward(1000);
    check('Browser stalls pause without skipping source history', await page.evaluate(() => !phaseBreakTest.state().running));
    await page.locator('#settings summary').click();
    await page.locator('#output').selectOption('native');
    const beforeSwitch = await page.evaluate(() => phaseBreakTest.snapshot());
    await page.locator('#output').selectOption('crt');
    check('Output changes preserve game state', await page.evaluate(state => JSON.stringify(phaseBreakTest.snapshot()) === JSON.stringify(state), beforeSwitch));
    await page.locator('#decay').selectOption('0.032');
    await page.locator('#quality').selectOption('3');
    check('Long afterglow and larger output initialize', await page.evaluate(() => phaseBreakTest.state().output === 'crt' && document.querySelector('#crt').width === 960));
    await page.locator('#frame').uncheck();
    check('Surround is optional', await page.locator('body').evaluate(el => el.classList.contains('no-surround')));
    await page.locator('#frame').check();
    const ready = createGame(); ready.state = 'playing'; ready.lives = 1; ready.ball = {x: 30, y: 245, vx: 0, vy: 150};
    await page.evaluate(state => phaseBreakTest.load(state), ready);
    await page.locator('#start').click(); await page.clock.runFor(50);
    check('Final miss shows game-over and restart', await page.evaluate(() => phaseBreakTest.snapshot().state === 'lost' && !document.querySelector('#overlay').hidden));
    await page.locator('#start').click(); await page.clock.runFor(50);
    check('Play again restores lives and score', await page.evaluate(() => phaseBreakTest.snapshot().lives === 3 && phaseBreakTest.snapshot().score === 0));
    await page.keyboard.press('KeyP');
    const winning = createGame(); winning.state = 'playing'; winning.level = 2;
    winning.bricks = [{x: 100, y: 80, w: 27, h: 10, phase: 0, alive: true, flash: 0}];
    winning.ball = {x: 113, y: 94, vx: 0, vy: -150};
    await page.evaluate(state => phaseBreakTest.load(state), winning);
    await page.locator('#start').click(); await page.clock.runFor(50);
    check('Final brick shows completed game', await page.evaluate(() => phaseBreakTest.snapshot().state === 'won' && document.querySelector('#overlay-title').textContent === 'Beautifully broken.'));
    report.cpuSample = await page.evaluate(() => phaseBreakTest.metrics());
    await page.evaluate(() => phaseBreakTest.loseContext()); await page.clock.runFor(50);
    check('Context loss leaves playable native output', await page.evaluate(() => phaseBreakTest.state().output === 'native'));
    await page.locator('#start').click(); await page.clock.runFor(50);
    check('Game can continue after graphics failure', await page.evaluate(() => phaseBreakTest.state().running && phaseBreakTest.snapshot().state === 'playing'));
    await page.close();
    const mobile = await browser.newPage({viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true});
    await mobile.clock.install({time: new Date('2026-09-09T12:00:00Z')}); await mobile.clock.pauseAt(new Date('2026-09-09T12:00:01Z')); await mobile.goto(base + '/apps/phase-break/?test'); await mobile.waitForFunction(() => window.phaseBreakTest);
    check('390px layout has no horizontal overflow', await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await mobile.screenshot({path: new URL('narrow.png', output).pathname, fullPage: true});
    await mobile.locator('#start').tap(); await mobile.clock.runFor(40);
    await mobile.locator('#phase').tap(); await mobile.clock.runFor(40);
    check('Touch launch and phase switch work in emulated viewport', await mobile.evaluate(() => phaseBreakTest.snapshot().phase === 1));
    const box = await mobile.locator('#arena').boundingBox();
    await mobile.locator('#arena').dispatchEvent('pointermove', {clientX: box.x + box.width * .8, clientY: box.y + box.height * .8, pointerType: 'touch'});
    await mobile.clock.runFor(40);
    check('Pointer coordinates map into source space', await mobile.evaluate(() => Math.abs(phaseBreakTest.snapshot().paddle - 256) < 2));
    await mobile.close();
    const unsupported = await browser.newPage();
    await unsupported.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type === 'webgl2' ? null : getContext.call(this, type, ...args); };
    });
    await unsupported.goto(base + '/apps/phase-break/?test'); await unsupported.waitForFunction(() => window.phaseBreakTest);
    check('Unavailable WebGL starts with native output', await unsupported.evaluate(() => phaseBreakTest.state().output === 'native'));
    await unsupported.close();
  } else if (suite === 'library') {
    await page.goto(base + '/lib/crt/validate.html'); await page.locator('#run').click();
    await page.waitForFunction(() => {try { return JSON.parse(document.querySelector('#report').textContent).pass !== undefined; } catch { return false; }}, null, {timeout: 120000});
    report.result = JSON.parse(await page.locator('#report').textContent());
    check('Public API numerical comparisons and lifecycle', report.result.pass);
  } else if (suite === 'package') {
    const missing = [];
    await page.route(base + '/_package/**', async route => {
      let path = new URL(route.request().url()).pathname.slice('/_package/'.length);
      if (path.endsWith('/')) path += 'index.html';
      const source = new URL('../.build/color-share/' + path, import.meta.url);
      try {
        const data = await readFile(source);
        const extension = path.split('.').at(-1);
        const contentType = {js: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json', png: 'image/png', glb: 'model/gltf-binary'}[extension] || 'text/plain';
        await route.fulfill({status: 200, contentType, body: data});
      } catch { missing.push(path); await route.fulfill({status: 404, body: 'Missing packaged resource'}); }
    });
    for (const path of ['apps/phase-break/?test', 'reader/', 'cabinets/', 'color.html', 'motion/']) {
      await page.goto(base + '/_package/' + path);
      await page.waitForLoadState('networkidle');
      if (path.startsWith('apps/')) {
        await page.waitForFunction(() => window.phaseBreakTest);
        check('Packaged game initializes CRT through copied library', await page.evaluate(() => phaseBreakTest.state().output === 'crt'));
      }
      check('Packaged ' + path + ' loads modules and assets', missing.length === 0 && errors.length === 0);
    }
    report.missingResources = missing;
  } else if (suite === 'regressions') {
    report.results = {};
    // Harness captures POST output locally; authored validation calculations run unchanged.
    await page.route('**/api/results', route => route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({path: 'captured-by-validation-harness'})}));
    for (const [name, path, button] of [
      ['spatial', '/experiments/spatial-lab/', '#validate'],
      ['temporal', '/experiments/temporal-lab/', '#validate'],
      ['motion', '/experiments/motion-lab/validate.html', '#run'],
      ['reader', '/experiments/reader/validate.html', '#run']
    ]) {
      console.log('RUN', name);
      await page.goto(base + path); await page.locator(button).click({timeout: 60000});
      await page.waitForFunction(() => {
        try { const r = JSON.parse(document.querySelector('#report').textContent); return r.pass !== undefined || r.validation?.pass !== undefined; }
        catch { return false; }
      }, null, {timeout: 120000});
      const result = JSON.parse(await page.locator('#report').textContent());
      report.results[name] = result;
      check(name + ' GPU reference comparisons', result.pass ?? result.validation.pass);
    }
  } else throw Error('Unknown suite: ' + suite);
  check('No browser JavaScript errors', errors.length === 0);
  report.pass = true;
} catch (error) { try { report.debug = await page.evaluate(() => ({state: window.phaseBreakTest?.state(), game: window.phaseBreakTest?.snapshot(), status: document.querySelector('#status')?.textContent})); } catch {} report.pass = false; report.failure = error.stack; console.error(error); process.exitCode = 1; }
finally {
  report.harnessSha256 = createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex');
  report.sourceSha256 = {...await hashes('../lib/crt/'), ...await hashes('../apps/phase-break/')};
  await writeFile(new URL(suite + '-validation.json', output), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
