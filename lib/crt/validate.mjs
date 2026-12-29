import {createDisplay} from './index.mjs';
import {MotionRenderer} from './internal/motion-gpu.mjs';
const $ = id => document.getElementById(id);
function pixels(gl, w, h) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const values = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, values);
  return values;
}
function input(w, h, k) {
  return Uint8Array.from({length: w * h * 4}, (_, i) => i % 4 === 3 ? 255 : (i * 17 + k * 51) % 256);
}
async function benchmark(canvas) {
  const display = createDisplay(canvas, {width: 320, height: 240, persistence: .012});
  const gl = canvas.getContext('webgl2'), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const data = input(320, 240, 0), gpuMs = [], cpuSubmissionMs = [];
  for (let i = 0; i < 15; i++) {
    const query = timer ? gl.createQuery() : null;
    if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    const start = performance.now();
    display.present({data, format: 'rgba8-srgb', timestamp: i / 60, duration: 1 / 60});
    const ms = performance.now() - start;
    if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); gl.flush(); }
    if (i >= 3) cpuSubmissionMs.push(ms);
    if (query) {
      for (let tries = 0; tries < 120 && !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE); tries++) await new Promise(r => setTimeout(r, 8));
      if (i >= 3 && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(timer.GPU_DISJOINT_EXT)) gpuMs.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(query);
    }
  }
  const capabilities = display.capabilities; display.dispose();
  const median = values => values.length ? [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] : null;
  return {source: [320, 240], output: [640, 480], sourceHz: 60, persistence: .012, warmups: 3, samples: 12,
    capabilities, gpuMs, cpuSubmissionMs, gpuMedianMs: median(gpuMs), cpuSubmissionMedianMs: median(cpuSubmissionMs),
    scope: 'Public present(): byte decoding, float upload, temporal integration, five spatial profiles, composition and display submission. GPU queries measure GPU execution only. Excludes game logic, Canvas painting/readback, browser composition and physical panel scanout.'};
}
$('run').onclick = async () => {
  $('run').disabled = true;
  const report = {kind: 'library-api', created: new Date().toISOString(), userAgent: navigator.userAgent, dpr: devicePixelRatio,
    physicalCalibration: false, comparisons: [], lifecycle: [], timing: null};
  try {
    for (const persistence of [0, .002, .012, .08]) {
      const canvas = $('screen'), referenceCanvas = document.createElement('canvas');
      const options = {width: 12, height: 8, outputWidth: 36, outputHeight: 24, persistence};
      const display = createDisplay(canvas, options), reference = new MotionRenderer(referenceCanvas, 12, 8, 36, 24);
      for (let k = 0; k < 10; k++) {
        const data = input(12, 8, k);
        display.submit({data, format: 'rgba8-srgb', timestamp: k / 60, duration: 1 / 60});
        const linear = Float32Array.from(data, (value, i) => i % 4 === 3 ? 1 : value / 255 <= .04045 ? value / 255 / 12.92 : ((value / 255 + .055) / 1.055) ** 2.4);
        reference.advance({hz: 60, frame() {return {width: 12, height: 8, timestamp: k / 60, duration: 1 / 60, data: linear};}}, k / 60, (k + 1) / 60,
          {tau: persistence || .024, persistence: persistence > 0, broadening: .65});
      }
      display.draw(); reference.reconstruct(); reference.draw(1);
      const actual = pixels(canvas.getContext('webgl2'), 36, 24), expected = pixels(reference.gl, 36, 24);
      const maxByteError = actual.reduce((max, value, i) => Math.max(max, Math.abs(value - expected[i])), 0);
      report.comparisons.push({persistence, maxByteError, pass: maxByteError <= 1});
      let callbackError=0;
      display.draw(({gl,texture,width,height,exposure})=>{
        const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
        const linear=new Float32Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,linear);const expectedLinear=reference.read();
        callbackError=linear.reduce((max,value,i)=>Math.max(max,Math.abs(value-expectedLinear[i])),0);
        if(exposure!==1)throw Error('Presenter exposure contract');gl.deleteFramebuffer(f);gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE7);
      });
      display.draw();const afterPresenter=pixels(canvas.getContext('webgl2'),36,24);
      report.comparisons.push({persistence,presentationCallbackMaxError:callbackError,pass:callbackError<1e-5&&afterPresenter.every((v,i)=>v===actual[i])});
      let rejectsGap = false;
      try { display.submit({data: input(12, 8, 0), format: 'rgba8-srgb', timestamp: 0, duration: 1 / 60}); } catch { rejectsGap = true; }
      display.reset(); display.present({data: input(12, 8, 0), format: 'rgba8-srgb', timestamp: 0, duration: 1 / 60});
      display.dispose(); display.dispose();
      let rejectsDisposed = false; try { display.draw(); } catch { rejectsDisposed = true; }
      report.lifecycle.push({persistence, rejectsGap, resetSucceeded: true, doubleDisposeSucceeded: true, rejectsDisposed});
      reference.dispose();
    }
    $('status').textContent = 'Measuring public display API…';
    report.timing = await benchmark($('screen'));
    report.pass = report.comparisons.every(c => c.pass) && report.lifecycle.every(c => c.rejectsGap && c.rejectsDisposed);
    $('status').textContent = report.pass ? 'All public API checks passed.' : 'API comparison failed.';
  } catch (error) { report.pass = false; report.error = error.message; $('status').textContent = 'Failed: ' + error.message; }
  $('report').textContent = JSON.stringify(report, null, 2);
  $('run').disabled = false;
};
