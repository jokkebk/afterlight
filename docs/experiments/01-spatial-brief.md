# Experiment 01: spatial reference versus GPU approximations

Started 6 September 2026. The user approved a reference/fast comparison approach and asked for autonomous experimentation with reviewable alternatives, covering both built-in and external displays.

## Decision to inform

Can we reconstruct the beam and then apply an independently averaged phosphor mask, or does preserving correlation between the signal and mask materially improve the result? Compare quality and cost before selecting an implementation.

## Scope and working choices

Use a flat, monochrome-capable raster with optional vertical RGB phosphor stripes. Test synthetic bitmap text, narrow lines, an impulse, frequency patterns, a gray ramp, and a white field. A small deterministic 192 × 120 source keeps the experiment inspectable. It is not an authentic VT100 font, resolution or calibrated device preset.

WebGL2 is an experimental host, not the final platform choice. The host reports Apple M3 Pro, 14 GPU cores, 36 GB RAM. Hardware inventory did not expose active display modes. The browser separately reports its viewport/screen metadata in each saved run; those values are not evidence of a panel's native resolution, gamut or refresh rate.

Test output scales of 1×, 2×, approximately 4× with fractional scaling, 4×, and 8×. The automated sweep changes output sample count, mask pitch and alignment. These simulate different sampling situations on one browser; they do not substitute for tests on multiple physical displays. Keep the built-in and external display targets equally in scope.

## Mathematical model

Source values mean linear excitation, not encoded sRGB or analog video voltage. Horizontal samples are held over each source-cell interval and convolved with a normalized Gaussian. Vertical rows are Gaussian traces centered at y = j + 0.5. Widths use source-cell units, with fixed widths in each run. Source support is zero outside the active image.

The screen pattern is a periodic set of vertical R/G/B openings, with black gaps. Each channel's aperture occupies `fill / 3` of a triad. Fill is 0.8 in this experiment. Transmission is 0 or 1; no brightness compensation is applied. The reference computes the area average of the product of emitted light and the corresponding channel's aperture over every output pixel.

Because the geometry is flat and separable, pixel integration can be calculated with Gaussian CDFs and their antiderivatives. Split the horizontal pixel footprint at mask boundaries, integrate each admitted interval, then integrate the vertical Gaussian traces. This avoids oversampling for this restricted model.

The CPU reference uses JavaScript double arithmetic, a documented polynomial CDF approximation, and Float32 output. Independent midpoint quadrature checks the integral implementation. Thus “reference” means an inspectable, more accurate evaluation of this declared model, not exact electron optics or a measured CRT.

## Alternatives

| Method | Calculation | What it establishes |
|---|---|---|
| CPU reference | Coupled signal/mask integration over the output pixel | Expected result for this model |
| GPU A: coupled | Same coupled integral in two separable GPU passes | Feasibility and float-arithmetic agreement |
| GPU B: averaged mask | Mean signal multiplied by mean mask coverage | Cost and error of discarding signal/mask correlation |
| GPU C: point mask | Mean signal multiplied by mask value at pixel center | Cheap baseline that exposes mask aliasing |
| GPU D: cached coupled | Precompute coupled horizontal weights when settings change; reuse them for source frames | Amortize integration cost while preserving the model |

Mode D uses an RGBA32F weight texture with 15 horizontal taps per output column. Rebuilding the weights uses the CPU integral and is reported separately from steady-state GPU cost. It is valid while weights do not depend on source content. Current-dependent beam width and nonlinear coupling will need separate experiments rather than silently reusing this assumption.

All methods retain the same physical parameters. Only the numerical approximation changes. The reference and GPU share the mathematical model; independent integration tests reduce, but do not eliminate, the risk of a shared modeling mistake.

## Measurements and limits

Compare linear RGB values before viewing exposure, clipping and sRGB encoding. Report MAE, RMSE, largest absolute channel error and relative L2 error. Exclude alpha. These are diagnostic errors, not a percentage of physical fidelity or perceptual acceptability. Spatially averaged scores must be reviewed with magnified edges and the amplified difference view.

GPU validation uses maximum absolute error below 0.0003 and RMSE below 0.00003 against the CPU reference. These are provisional numerical agreement thresholds for source excitation near 0–1, not monitor-fidelity tolerances.

Cost comparison warms each method for three renders, then collects twelve observations. Use `EXT_disjoint_timer_query_webgl2` when available, discard disjoint or unavailable query results, and report separate CPU submission timings. CPU reference generation, source upload, readback, comparison and final display are outside the GPU timer. CPU submission time measures JavaScript command submission and does not establish GPU completion. The two-pass experiment does not represent total application frame time. Twelve samples are exploratory, not a sustained thermal/performance benchmark.

Browser preview scaling can obscure the computed pixel structure. The magnifier displays discrete output samples and PNG export preserves the computed image size. Modern output subpixels, viewing distance, refresh and color management still need separate physical-display checks.

## Explicitly deferred

Temporal response and source-event timing, beam widening with current, load-dependent geometry, signal decoding, light spread, glass, curvature, chassis, and Markdown selection/search/accessibility are outside this slice. The next experiment should add a correctly timed temporal state model and compare impulse and scrolling fixtures. Reader integration then tests whether browser document semantics and a GPU image can coexist acceptably.

## Primary API documentation consulted

- [Khronos WebGL2 specification](https://registry.khronos.org/webgl/specs/2.0/)
- [Floating-point render targets](https://registry.khronos.org/webgl/extensions/EXT_color_buffer_float/)
- [Disjoint GPU timer queries](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/)

These establish API behavior, not support or speed on every browser. The application checks extensions at runtime.
