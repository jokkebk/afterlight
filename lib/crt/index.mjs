import {MotionRenderer} from './internal/motion-gpu.mjs';
import {checkOptions, decodeFrame} from './frame.mjs';
export {createEffects} from './effects.mjs';
export {EFFECT_DEFAULTS, EFFECT_PRESETS, checkEffects} from './effects-model.mjs';

/** Experimental raster API. Owns GPU resources, never input, DOM layout or a clock. */
export function createDisplay(canvas, options) {
  const config = checkOptions(options);
  const renderer = new MotionRenderer(canvas, config.width, config.height, config.outputWidth, config.outputHeight);
  const decoded = new Float32Array(config.width * config.height * 4);
  let index = 0, disposed = false, ready = false;
  const params = {tau: config.persistence || .024, persistence: config.persistence > 0, broadening: config.beamSpread};
  function alive() {
    if (disposed) throw Error('Display has been disposed.');
    if (renderer.gl.isContextLost()) throw Error('Graphics context lost; recreate the display or use native output.');
  }
  const display = {
    capabilities: Object.freeze({...renderer.gpu.info, backend: 'webgl2', timing: 'one output interval per source frame'}),
    submit(frame) {
      alive();
      const packet = decodeFrame(frame, config, index, decoded);
      const source = {hz: config.sourceHz, frame(k) {
        if (k !== index) throw Error('Unexpected source frame request.');
        return packet;
      }};
      renderer.advance(source, index / config.sourceHz, (index + 1) / config.sourceHz, params);
      index++;
      ready = true;
    },
    draw(present) {
      alive();
      if (!ready) return;
      renderer.reconstruct();
      if (present !== undefined && typeof present !== 'function') throw Error('Presenter must be a function.');
      if (present) {
        const gl = renderer.gl;
        try { present({gl, texture: renderer.gpu.output.t, width: config.outputWidth, height: config.outputHeight, exposure: config.exposure}); }
        finally { gl.bindVertexArray(renderer.gpu.vao); gl.activeTexture(gl.TEXTURE0); }
      } else renderer.draw(config.exposure);
    },
    present(frame) { display.submit(frame); display.draw(); },
    reset() { alive(); renderer.reset(); index = 0; ready = false; },
    dispose() { if (!disposed) { renderer.dispose(); disposed = true; } }
  };
  return display;
}
