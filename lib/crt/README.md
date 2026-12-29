# CRT · experimental raster library

Copy this directory into a browser project and import `index.mjs`. No build, package manager, application code, cabinet assets or experiment directories are required. Serve ES modules over HTTP.

```js
import {createDisplay} from './lib/crt/index.mjs';

const display = createDisplay(outputCanvas, {
  width: 320, height: 240,         // source samples; fixed for this instance
  outputWidth: 640, outputHeight: 480,
  sourceHz: 60,
  persistence: .012,              // seconds; 0 deliberately disables afterglow
  beamSpread: .65, exposure: 1
});

// Call once per source frame, starting at index 0. The host owns the clock.
function presentFrame(imageData, index) {
  display.present({
    data: imageData.data, format: 'rgba8-srgb',
    timestamp: index / 60, duration: 1 / 60
  });
}

// When the host is finished:
// display.dispose();
```

For several simulation ticks in one browser callback, call `submit(frame)` for every frame, then `draw()` once. This preserves the temporal history while presenting the last simulated output interval. It does not integrate the whole browser callback into one exposure.

## Contract

- Source is opaque RGBA in top-to-bottom row order. Alpha is ignored. `rgba8-srgb` accepts `Uint8Array` or `Uint8ClampedArray`, converts encoded bytes to linear light once, and reuses an internal float buffer. `rgba32f-linear` accepts finite `[0, 1]` RGB values in a `Float32Array`. Input data may be reused after `submit()` returns.
- Dimensions, color encoding and source cadence are explicit. One source frame produces one simulated output interval of the same duration. Packets must be contiguous and start at timestamp zero. `reset()` clears history and restarts that timeline; it does not draw a replacement image until another packet arrives.
- The host owns input, simulation, scheduling, pause/resume, CSS layout, source generation, Canvas readback, and fallback UI. The library installs no global listeners or animation loop.
- Spatial and temporal calculations are the existing five-profile motion model. Each progressive raster sample deposits period-normalized energy at its scan position. Persistence uses a single exponential; the profile selected at excitation remains fixed while fading. There is no RGB mask or signal decoder in this entry point yet.
- Output dimensions must be at least the source dimensions. CSS may scale the canvas independently. Fixed output dimensions are intentional; recreate the display to change allocation or effect configuration, then resubmit an appropriate initial image. Recreating clears phosphor history.
- WebGL2 and renderable float textures are required. Creation throws if unavailable. `capabilities` describes the initialized backend. Methods reject a lost graphics context or a disposed instance. The host can retain a native Canvas presentation, as Phase Break does. `dispose()` is idempotent.

The initial interface is **experimental**, not a promise of a stable production API. It deliberately covers a fixed-cadence raster consumer. Independent source/output rates remain supported by the research motion engine but are not exposed by this convenience API. GPU texture input, PAL processing, masks, baked cabinet composition, interlace and live frame queues remain future integrations.

## Verification

`node lib/crt/test-api.mjs` checks color conversion, invalid packets/options and the independent import boundary. `lib/crt/validate.html` compares the public byte-input adapter against the retained linear-input renderer and measures public `present()` calls with GPU timer queries when available. The spatial, temporal, motion and reader reference labs retain their independent numerical comparisons. See [Phase Break findings](../../docs/experiments/16-phase-break-findings.md).

`internal/` is implementation detail, including retained reference mathematics used by the research labs. Applications should import only `index.mjs`. Numerical agreement establishes implementation agreement with the proposed models; it does not establish physical CRT calibration.

## Optional texture and instability stages

`createEffects(gl)` is also exported from `index.mjs`. It accepts a caller-owned WebGL2 context with float render targets and exposes `render(texture, width, height, timeSeconds, effects, stage)` plus `dispose()`. This is a separate stage API; `createDisplay` does not implicitly add effects or expose its private textures. The Aster 73 cabinet study is its first consumer.

The `signal` stage accepts opaque, encoded RGB floats in [0,1] (including normalized RGBA8 textures), adds monochromatic grain and horizontal displacement, and returns encoded RGB. Place it before transfer, excitation and beam reconstruction. The `surface` stage accepts nonnegative linear light, multiplies it by a tube-fixed gain texture and rolling gain, and returns linear light without clamping HDR. Place it after beam reconstruction and before housing-light measurement/projection/output encoding. This is an authored appearance model, separate from the library's phosphor-history simulation.

Both input textures must belong to this context, have exactly the supplied dimensions, and use row zero as the top of the image. Alpha is ignored and active stages output one. A stage with zero amplitudes returns the original texture without a draw or allocation. `render` validates controls and time; `checkEffects`, `EFFECT_DEFAULTS` and `EFFECT_PRESETS` are exported for hosts. Controls are documented in the [Aster model](../../experiments/texture-lab/README.md). Presets are immutable.

Each active stage owns one reusable RGBA32F output texture/framebuffer; resizing a stage replaces its output. Do not feed a stage its own output, retain its output across another call to that stage, or delete its textures yourself. The pass owns a VAO/program and changes framebuffer, viewport, program, active texture, VAO, blend/depth/scissor state and color mask; callers must bind the state required by their next pass. It does not restore arbitrary host GL state. It never owns the input texture, context, source clock or animation loop. `dispose()` releases its resources and is idempotent.

Time is explicit and bounded to 0–86400 seconds. The same settings/source/time reproduce the same output regardless of callback history. A host decides how pause, hiding and reduced motion affect this clock. CPU reference and GPU checks live in `experiments/texture-lab/`; the standalone library still imports no experiment files.

## Linear-light presentation callback

`display.draw(present)` may receive a synchronous callback instead of drawing directly. After temporal reconstruction it receives `{gl, texture, width, height, exposure}`: a borrowed RGBA32F linear-light texture, with row zero at the top, from the display's own WebGL2 context. The callback is responsible for final exposure, encoding and presentation. Do not mutate/delete the texture, retain it beyond the callback, re-enter display methods, or use another context. The default `draw()` and `present(frame)` remain unchanged.

This supports the arcade's cabinet compositor without copying the reconstructed screen through an encoded Canvas or reconstructing its beam twice. Reconstruction dimensions remain fixed even if a presenter changes the visible canvas size. Restore the canvas to those dimensions before switching back to default drawing. Callbacks may change framebuffer, viewport, programs and texture bindings; the display restores its VAO and texture unit zero afterward. Other global GL state (blend/depth/scissor, pixel-store settings) must remain compatible. The callback allocates and disposes its own resources before the parent display is disposed.

[Cabinet presentation](cabinets/README.md) is available as a separate entry point.
