# Aster 73 · texture, grain and instability

Initial-release record, 11 September 2026. For the revised compact chassis and material wear, see [the subsequent findings](18-aster-compact-wear-findings.md). Initial asset/report versions are retained in Git commit `cd1a255`; the working-tree reports now track the revised model.

A fictional 1970s cabinet and opt-in appearance effects, not a physical monitor calibration.

## Result

The [Aster picture lab](../../experiments/texture-lab/README.md) provides independent tube texture, animated grain, rolling illumination and horizontal weave, with restrained defaults, an exaggerated preset, exact paused bypass/restore, five authored pictures, three phosphor choices, adjustable room/picture levels and saved JSON/PNG views. The chassis dials support dragging, keyboard arrows, Home and End; matching native sliders remain usable on narrow screens. Reduced-motion preference starts the instrument paused. Hidden pages pause; unsupported/lost graphics contexts retain source-picture selection and a plain preview.

The shared `createEffects` API is exported from `lib/crt/index.mjs` and has no experiment dependencies. The encoded cabinet path applies grain/weave before excitation and fixed texture/roll after phosphor reconstruction, before measuring housing illumination. The existing `createDisplay` timing adapter remains unchanged and does not implicitly apply these stages. Existing game/reader presets are unchanged. The static package includes the new instrument at `aster/` and the visual studio links to it. No public deployment was performed.

## Appearance and timing boundaries

The tube texture is a seeded gain field, not a calibrated phosphor mask or glass material. Grain is monochromatic encoded-signal noise with an authored spectrum. Weave is coherent per-row source displacement, not a sync-lock circuit. Roll is a periodic raised-cosine linear-light envelope with its mean removed, not a modeled electrical fault or shutter exposure. It does not change beam width with roll brightness.

The study holds its selected source image. Its effect clock advances in elapsed seconds; callback rate changes only when a snapshot is presented. Animation submits at most 30 renders/s and uses a GPU completion fence. Off, bypassed and wholly stationary settings need no recurring GPU draw. This is separate from timestamped raster-source playback, output-interval integration and physical-panel refresh. Temporal hash indices and bounded phases are computed before float upload to prevent long-session precision loss. The host pauses at the supported 24-hour time limit.

## Cabinet and bake

The original Aster 73 design has a 440 × 330 mm authored front, 300 × 225 mm spherical tube, walnut surround, satin-metal trim and control panel, individual speaker louvers, turned/knurled controls, screws and feet. All dimensions and materials are invented. The GLB contains actual front geometry and basic PBR materials; the browser displays a fixed view using room, coverage and twelve screen-light response maps. It does not provide a live orbiting view or model the rear enclosure/electronics. The Blender source reproduces the procedural walnut material, which is not fully represented in GLB.

Blender 4.5.9 LTS / Cycles CPU, six rendering threads, 96 room samples, 32 samples per lighting basis, 96 samples for the independent white emitter. The full bake took 58.74 seconds in this run. Screen-region response storage is 8-bit sRGB with output dithering disabled. The runtime decodes to linear half-float textures before interpolation. The room output is 1500 × 1170; basis images are 500 × 390, from a 4 × 3 emitter grid. Runtime images and manifest total 1,030,616 bytes, excluding the optional GLB.

The independent white-emitter comparison reports:

| Measurement | Aster 73 |
|---|---:|
| Basis-sum linear RMSE | 0.0019371 |
| Maximum absolute linear error | 0.084989 |
| Relative L2 error | 0.080346 |
| Total energy ratio, basis sum / white | 0.999042 |

These are approximation measurements, not a claim of exact light transport. They include Monte Carlo variance, independent denoising and stored-image quantization, and exclude the error of representing arbitrary screen content by regional means. Full records and asset hashes are in `experiments/cabinet-lab/results/bake-validation.json`.

## Validation evidence

- Fourteen CPU effect/look groups pass: exact bypass, seeded noise, fixed texture, black/color preservation, unresolved-texture attenuation, mean-preserving continuous roll, direction/stationary behavior, bounded coherent weave, moving monochromatic grain, repeated snapshots, extreme settings, input immutability and strict look validation.
- Fourteen cabinet groups pass, including the new profile's camera round trips, framing, control anchors and nonempty GLB.
- Spatial (11), temporal (6), color (9), Markdown, public API and cabinet-profile Node checks pass.
- Browser effect validation passes 69 comparisons/contracts on both SwiftShader and native Metal. Maximum absolute RGB error is **0.000153393** on SwiftShader and **0.0000224113** on Metal, against a 0.00025 threshold. The reference is double precision; the GPU uses float arithmetic and backend trigonometric approximations.
- Cabinet browser checks pass all 21 image comparisons across the three fronts, plus regional-mean orientation. Sampled final-image error is at most **one 8-bit sRGB level**, below the three-level threshold.
- Desktop/narrow browser checks cover all four dial bindings, pointer and keyboard use, exact bypass/restore, presets, roll direction and stationary controls, source/phosphor choice, power, pause/resume, JSON/PNG export, exact look import, malformed imports, reduced motion and graphics loss/unavailability. The retained screenshots show desktop, exaggerated, after-hours and 390 px layouts. Narrow tests use desktop Chromium viewport/touch emulation, not physical mobile hardware.
- Existing spatial, temporal, motion, reader and public-library browser comparisons pass. The static package loads the new instrument, studio, reader, timing study and game without missing runtime assets or JavaScript errors.

Browser records are under `experiments/texture-lab/results/` and include browser version, source/harness hashes and explicit calibration status. Validation tools are `tools/validate-aster.mjs` and the standalone `validate.html` in the lab. The geometry/bake source retains its separate manifest hash.

## Performance conditions

The native test uses Chromium / ANGLE Metal on **Apple M3 Pro**. After three warm-ups, twelve GPU timer-query samples measure the new 320 × 240 signal pass plus 960 × 720 surface pass at exaggerated amplitudes (reverse speed −0.4 screen heights/s, width 0.08, seed 65535):

| Measure | Median | P95 |
|---|---:|---:|
| GPU execution | 0.455416 ms | 0.916375 ms |

This excludes source upload, existing phosphor reconstruction, cabinet composition, readback, scheduling and physical presentation. It is not a full-app frame-time or frame-rate claim. CPU submission samples are below or near the browser's 0.1 ms clock granularity (reported values 0–0.1 ms), which must not be interpreted as zero CPU work or as GPU time. SwiftShader exposes no usable GPU timer queries here, so its GPU result is null. `CRT_HARDWARE=1 node tools/validate-aster.mjs gpu` selects Metal on this macOS setup.

## Remaining boundaries

The new effects are available as independent shared stages and through the Aster cabinet study. Integrating them into the fixed-cadence game adapter or native document reader would need a separate host/API change. The existing roadmap's reusable bloom and convergence work remains open. No interlace, RF receiver, camera shutter, phosphor wear, rear cabinet or historical calibration is implied by this release.
