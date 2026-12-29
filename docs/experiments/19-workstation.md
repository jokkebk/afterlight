# Afterlight workstation · 16 December 2026

## What changed

The two classic fronts, Aster 73 and Terminal 74 share one studio. All four keep their existing meshes, screen masks, camera projection and 12 baked light responses. Each gets an original keyboard with Nordic legends. The PC board has a separate function bank and keypad. The home computer uses a side bank of four keys. Aster has timber cheeks and a bronze panel. Terminal uses a rounded shell, sage modifiers and orange accents. The desk, keyboards and material treatments are artist impressions.

The baseline was commit `3cb9af1`. Its main bottleneck in full-colour playback was CPU conversion of every pixel to Oklab even when no palette was selected. Both the held and temporal GPU paths also computed the same vertical beam integrals at every column, produced five complete images and read those images back into a sixth draw pass.

## Measurements

Apple M3 Pro, Chromium 151.0.7922.34 headless, ANGLE Metal, WebGL2, 1440 × 940 viewport at 1×. Both versions use a 320 × 200 input raster, 960 × 720 linear phosphor, 1200 × 1080 Commodore 1702 output and 16 projected samples per output pixel. The C64 mode quantizes 160 × 200 first. Values below are medians of three run medians in milliseconds. Order was old, new, new, old, old, new.

| Work per frame | Before | After | Speedup |
|---|---:|---:|---:|
| Orbit, RGB, live studio controls | 15.5 | 3.7 | 4.2× |
| Orbit, C64 palette and composite PAL | 21.1 | 11.1 | 1.9× |
| Synthetic full RGB, same neutral settings | 14.7 | 2.3 | 6.4× |
| Synthetic RGB with new effects | — | 2.6 | — |
| GPU query, excitation through 4 × 3 means | 4.023 | 1.275 | 3.2× |
| GPU query, same plus cabinet | 8.689 | 2.789 | 3.1× |

The first four rows use four warmups and 17 wall-clock samples with a blocking one-pixel read. Orbit exercises the actual position slider, scene generation, palette, upload, rendering and synchronous DOM work. It uses each version's startup effects. Synthetic frames start at supplied bytes and exclude scene generation and UI. The enhanced case adds glow, gun separation, cabinet wear, edge falloff, pilot light and texture. These measurements exclude page load, cold shaders, browser compositing, presentation and panel refresh. They do not predict a monitor's FPS.

The last two rows use three warmups and 15 valid WebGL elapsed queries per run with already uploaded input. Timers operate independently of wall-clock readback and cannot be subtracted from it. Whole-cabinet GPU median varied considerably (5.80–9.68 ms before and 2.68–2.81 ms after). Orbit RGB varied from 15.0 to 15.6 and 3.6 to 3.7 ms. C64/PAL varied from 20.9 to 24.1 and 11.0 to 11.7 ms. Palette choice matters. No physical tube or mobile device was measured.

To repeat, serve the two checkouts locally on different ports with `python3 tools/serve.py --port PORT`. Install Playwright in the revised checkout's ignored `.build/` or set `PLAYWRIGHT_MODULE` to its entry file. Run the new runner against both local roots.

```sh
node tools/benchmark-studio.mjs http://127.0.0.1:8770 http://127.0.0.1:8771
```

## Tradeoffs and implementation

* RGB now copies the input and forces opaque alpha. Dithered palettes decode from per-phase tables. C64 reuses the 16 distances per pixel in its greedy cell search. A separate deterministic comparison against the previous transform matched the entire output object for all six modes at dither 0, 0.45 and 1.
* The shared five-profile renderer caches one vertical table per set of beam widths. Eleven rows cover ±8σ for the supported widths and output scales. The sum reads five horizontal intermediates directly. At the studio size this replaces five 960 × 720 RGBA32F targets with four extra 960 × 200 targets and a small weight table. The comparison reference texture is allocated only on demand. The independent spatial and temporal reference paths remain available.
* A WebGL sampler uses hardware floating-point interpolation when available. The explicit four-texel interpolation path remains for other devices. The studio renders live scene frames at up to 60 submissions/s, skips busy GPU intervals and avoids rebuilding source previews or unrelated controls every frame.
* Red and blue sample opposing neighbours in linear light before beam splitting, with displacement increasing with squared distance from the centre, capped at the selected source-pixel offset. Outside the source is black. Monochrome bypasses this stage. Glow adds a separable binomial blur of the 4× downsampled phosphor during projection. Its fixed radius and gain describe an artistic halo. It does not feed back into screen-to-housing transport. Edge shading attenuates the direct picture radially.
* Aster wear blends the existing two sets of bakes. Other fronts get deterministic surface grain, spotting and warmth outside the mask. The lamps follow the authored lens positions. Keyboard spill uses sparse, bottom-weighted source colours to avoid reading the GPU back during playback. It omits PAL and optical changes. It is separate from the baked housing light.
* Seven server entry points now share one implementation. The combined Python source fell from 345 to 158 lines. The project as a whole gained lines with new controls, shaders, readable keyboard code and tests. The older source includes many single-line functions and stylesheets, so raw line counts are a poor measure of renderer complexity.

## Checks

Run the Node tests under `experiments/*/test-*.mjs`, `lib/crt/test-api.mjs` and both arcade game test files. Browser checks cover the spatial and temporal lab validation buttons and the color, cabinet, motion, texture, signal, reader and library validation pages. Color checks include a displaced-channel CPU comparison and monochrome bypass. Cabinet validation covers all four fronts. The studio's `interaction-checks.html`, `signal-checks.html` and `device-checks.html` cover typing, dials, profiles, graphics fallback and small layouts. The reader's interaction suite covers native selection.

The arcade, Phase Break, Aster and packaged-page checks ran against local copies. Additional checks used the actual physical-key event path, a typed profile round trip without its text, playback, and the static package with hardware float filtering disabled. Numerical agreement checks implementation consistency. The new surface and lighting choices have no physical calibration.
