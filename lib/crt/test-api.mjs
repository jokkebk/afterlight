import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import {checkOptions, decodeFrame} from './frame.mjs';
const options = checkOptions({width: 1, height: 1});
const target = new Float32Array(4);
const bytes = {data: new Uint8ClampedArray([0, 128, 255, 0]), format: 'rgba8-srgb', timestamp: 0, duration: 1 / 60};
decodeFrame(bytes, options, 0, target);
assert.equal(target[0], 0); assert(Math.abs(target[1] - .2158605) < 1e-6); assert.equal(target[2], 1); assert.equal(target[3], 1);
const linear = {...bytes, data: new Float32Array([.1, .2, .3, .5]), format: 'rgba32f-linear'};
decodeFrame(linear, options, 0, target); assert(Math.abs(target[1] - .2) < 1e-7);
for (const bad of [{timestamp: .01}, {duration: 1 / 30}, {format: 'guess'}, {data: new Uint8Array(3)}, {timestamp: NaN}]) {
  assert.throws(() => decodeFrame({...bytes, ...bad}, options, 0, target));
}
for (const value of [NaN, Infinity, -1, 1.1]) {
  assert.throws(() => decodeFrame({...linear, data: new Float32Array([value, 0, 0, 1])}, options, 0, target));
}
for (const bad of [{width: 0}, {height: 2.5}, {outputWidth: 0}, {sourceHz: 0}, {persistence: .001}, {exposure: Infinity}, {beamSpread: 2}]) {
  assert.throws(() => checkOptions({width: 1, height: 1, ...bad}));
}
for (const folder of ['./', './internal/']) for (const file of await readdir(new URL(folder, import.meta.url))) {
  if (!file.endsWith('.mjs')) continue;
  const source = await readFile(new URL(folder + file, import.meta.url), 'utf8');
  assert(!/from\s+['"][^'"]*(?:experiments|apps)\//.test(source), `Library imports a consumer: ${file}`);
}
console.log('API color conversion, timestamps, dimensions, ranges and independent dependency boundary passed.');
