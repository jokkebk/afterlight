# Afterlight Terminal · picture tuning

19 December 2026 · Apple M3 Pro · Electron 45.8.1 · WebGL 2

The terminal originally selected RGB, green or amber and held the monitor, beam and signal at fixed settings. The new [picture control](../../apps/terminal/README.md#tune-the-picture) combines four housings, three phosphors, ten built-ins, named presets and a custom mix per phosphor. The three colours have independent preferences. At strength zero each preset returns the Clean parameters. Plain text continues to bypass the entire simulation.

## Which effects reach the terminal?

| Setting | Model and limits | Animation when idle |
| --- | --- | --- |
| Clean | sRGB to linear light, colour or tinted luminance, beam widening, curved glass, low bloom and twelve regional light responses on the case | None |
| Raster | Fixed gain texture at two spatial scales and a periodic scan-line pattern | None |
| Grille | Five-sample grille pitch with common dark gaps and RGB lobes. Monochrome retains its tint and gets a softer edge | None |
| Bloom | Light defocus, a tight Gaussian halo, edge falloff and glass reflection | None |
| Echo | A weak four-tap trailing edge and a smaller signed pair for ringing | None |
| Afterglow | Peak hold with exponential decay in linear light. Maximum time constant 230 ms | Up to 20 Hz, stops after seven time constants |
| Drift | Local sync pull around a 10.4 s travelling front and occasional magnetic deflection | Up to 20 Hz |
| Snow | Encoded-signal noise, mild instability and soft focus | Up to 12 Hz by default, 0–60 Hz noise clock |
| Roll | Luminous downward sweep with a fast front and a longer wake. Period 8.6 s | Up to 20 Hz |
| Worn out | 11.6 s downward sweep, magnetic interference, noise, weak echo, grille and case wear | Up to 16 Hz |

## Revision 0.6.0 · 25 December 2026

The original terminal fitted every grid into a 960 × 720 beam image and scaled the final canvas from the cabinet bake dimensions. A close-up of Terminal 74 could therefore enlarge both the 960 × 720 beam and the 1260 × 990 composite. The renderer now sizes the beam from the projected tube, sizes the canvas from its CSS dimensions and pixel ratio, and requests larger glyphs for enlarged grids. A flat Display view bypasses the cabinet, its spill lighting, reflections and curved projection. It retains the phosphor, scan pattern, glow, noise and temporal effects. Its Auto grid centres the text at whole device pixels.

Auto keeps at least the original beam sample count for curved views and supersamples smaller cabinets up to 2× CSS size. Fine raises the scene scale to at least 2× CSS or 1.35× device scale. The full cabinet canvas is capped at about 16.8 megapixels, its beam at 9.4 MP, and each dimension at 8192 pixels. Flat output shares the canvas limit. Economy targets one sample per CSS pixel with a 2.07 MP canvas budget and the original curved raster. The baked housing images have finite detail. More samples can smooth edges but cannot recover detail missing from the source.

The keyboard already requested WebGL antialiasing and reported four samples per pixel on this Mac. Auto now draws it at a minimum of 2× CSS resolution and Fine at 2.5× or 1.35× device scale, capped at 4096 pixels wide. Economy requests 1×. The cabinet is a filtered image composite on a full-screen triangle. Its antialiasing comes from filtering and scene sampling. The halo and regional illumination paths sample the entire resized beam, with denser taps for larger footprints.

### Measurements

Apple M3 Pro, hidden muted Electron 45.8.1, Terminal 74, RGB, Auto grid and rendering, unpinned controls, 1440 × 1000 CSS pixels. The 2× run forced the Electron scale factor. GPU times are medians of one-line edits from upload through final draw, excluding the first three of 16 writes. Idle CPU is cumulative Electron process time over roughly 1.4 seconds in percent of one core. Shell commands and GPU execution time are outside that CPU measurement.

| View | Scale | Beam | Clean GPU ms | Worn out GPU ms | Clean idle CPU | Worn out idle CPU |
|---|---|---|---:|---:|---:|---:|
| Desk | 1× | 988 × 741 | 1.28 | 2.99 | 7.8% | 13.5% |
| Close-up | 1× | 1367 × 1025 | 1.49 | 4.60 | 1.5% | 14.2% |
| Display | 1× | 1440 × 1000 | 0.77 | 3.30 | 1.1% | 8.7% |
| Desk | 2× | 1400 × 1050 | 1.38 | 3.55 | 5.2% | 15.7% |
| Close-up | 2× | 2734 × 2050 | 4.99 | 7.82 | 2.4% | 7.7% |
| Display | 2× | 2880 × 2000 | 2.12 | 8.65 | 1.5% | 11.2% |

Clean made zero idle CRT draws. Worn out made about 16 per second. These short samples do not predict frame rates on other GPUs, sustained power or physical monitor behaviour. The menu samples app CPU and CRT updates only while visible. Use the desktop test’s `--retina` flag for 2× coverage. Tests simulate the full-screen entry event in a hidden window to avoid changing the desktop.

## Revision 0.5.0

A named preset captures the Custom base, slider edits, master strength and animation switch. Like the built-ins it leaves the monitor and phosphor alone. Each preset has a stable ID so a rename preserves the selection and dial position. Aster 73 now has a Tune control beside its four dedicated effect knobs.

The local preset list lives in `afterlight.presets.v1`, separate from the per-colour preferences in `afterlight.tuning.v1`. Existing Custom mixes remain available. A preview stays in its window until explicitly saved or discarded. Windows receive changes through storage events. Deleting a preset switches any colour still using it to Clean. Named presets use the same rendering path as Custom.

## Revision 0.4.0

Custom stores the source preset and bounded overrides for 17 controls, independently per phosphor. Untouched values retain the original precision, including values that round on the sliders. Preset and custom strengths are separate. The Grille setting reduces wire modulation from 1.0 to 0.62 and edge separation from 0.9 to 0.7. Echo increases the reflection weight from 0.096 to 0.115 while retaining its short delay.

[Analogue television snow](https://docs.fcc.gov/public/attachments/FCC-05-199A4.pdf#page=77) is noise from reception and receiver electronics. Its intensity can vary along each scan line. The [ITU conventional television timing tables](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.470-5-199802-S%21%21PDF-E.pdf#page=2) give 50 interlaced fields per second for common 625-line systems and about 59.94 for 525-line colour NTSC. Each field covers alternate lines. These are timing references for a normally scanning receiver. Noise itself has no fixed animation rate.

Afterlight simulates a continuous blend between seeded noise patterns on a progressive raster. The Snow preset defaults to 8 new patterns per second, down from 24. Its signal clock also drives the preset's slight horizontal weave. The Worn out preset retains its 24 Hz noise clock. Roll, magnetic pulses and afterglow use independent elapsed time. The animation scheduler sleeps for a frozen picture, continues a mixed animation after a trace expires and can sleep between isolated magnetic pulses. The optional high-rate clock uses display callbacks and skips missed deadlines.

A hidden Electron probe on the M3 Pro counted approximately 0, 11, 15, 46 and 55 cabinet redraws per second at 0, 8, 24, 50 and 60 Hz with idle text. These are 1.5-second callback samples, not measurements of physical refresh or guarantees of sustained performance.

## Revision 0.3.1

* The old blur sampled every other texel of an already downsampled image. The revised halos sample all 15 neighbouring positions on each axis with normalised Gaussian weights. Bloom gain at maximum falls from 0.64 to 0.235. Afterglow's maximum gain and halo standard deviation decrease about 20% each, with the original 230 ms decay. Echo's reflected component falls from 32% at nine samples to 9.6% spread across one to four samples.
* The [library effects](../../lib/crt/README.md#optional-texture-and-instability-stages) provide fixed texture, weave and noise. The [terminal shader](../../apps/terminal/beam.mjs) adds light to dark areas as well as modulating existing emission. A periodic distance keeps the wake continuous across the wrap. Drift displaces rows near this front. Aster has a separate worn material bake. Other cabinets use procedural patina.
* Drift and Worn out each trigger one two-second magnetic pulse at a varying offset within each 17-second interval. The local deflection rings and decays. RGB also shows a temporary purity error and convergence shift. A manual pulse works on every preset, independently of the preset strength. Reduced motion and disabled animation suppress it.
* The [preset table](../../apps/terminal/signal.mjs) defines the peak values. The renderer reuses the steady beam for Roll, Drift and manual pulses over static text, with no new text upload. Clean, Raster and Snow matched version 0.3.0 pixel for pixel on a Terminal 74 RGB text and colour-bar fixture at 78% strength and 2 s.

These are artistic approximations. The stripes are a display pattern. They do not model subpixel mask geometry. The echo is a short spatial filter. A terminal delivers asynchronous updates, so the trace uses elapsed time and a held image between events. It does not replay raster arrival times. Full PAL encoding/decoding, interlacing, shutter timing and independent display refresh studies remain outside this path. Numerical agreement with a software reference does not establish physical calibration.

## Rendering choices

* The preserved xterm canvas feeds a texture directly. A shader fits it to the original 960 × 720 raster and 4.7% margins. For a static preset, a row edit transfers just those rows with padding and restricts projection into the raster and both beam passes. The halo and case illumination still respond globally.
* At this 1:1 scale, drive 1 and spread 0.24, the highest band coordinate is 0.96. Two of the five profiles have nonzero weights. Preintegrate the shared beam kernels over a 3 × 3 neighbourhood, then excite and deposit with two half-float targets. The general colour path remains available for other scales and masks.
* The compact [cabinet renderer](../../lib/crt/cabinets/gpu.mjs) reconstructs the projected footprint with four bilinear taps, neglecting subpixel cross-axis shear. It averages 4 × 4 twice before reducing each 15 × 15 tile to a light measurement. The twelve basis responses combine on the native bake grid before interpolation. Programs cache uniform locations, and frozen controls are sent again only when a setting or housing changes. Other applications retain the general path by default.
* A motion tick reuses the last text texture. Afterglow reuses the steady beam until the next edit. The idle clock stops on blur, hidden documents, Plain text, reduced motion or disabled animation. Actual PTY output still updates the terminal. The rates above bound extra animation callbacks only. Static views need no ongoing CRT redraws.

## Verification

Run the [terminal checks](../../apps/terminal/README.md#checks) with `--picture --benchmark`. The development launcher uses a temporary home and a muted hidden window with throttling disabled. The checks never run an agent.

* 120 preset combinations at 78% and at maximum, twelve additional mixed combinations, zero versus Clean, expected motion, decay and reset, fixed source replay, scissor versus full redraw, input focus, dial coordinates and actions, per-colour preferences, reduced motion, idle draw and upload counts, and the existing PTY and context-loss checks.
* Across all twelve Clean comparisons on a fixed colour/text raster, the largest difference was 2 of 255 per RGB channel. The largest RMS was 0.115 codes rounded up. The test allows a peak of 5 and RMS below 0.35. Separate real xterm edits at the top, middle and bottom must match a fresh full upload exactly.
* Node library and lab checks, terminal unit tests, Markdown tests and browser validations for the public API, spatial and temporal models, colour/optics, texture stages, cabinet lighting, studio interactions and reader.

## Additional checks for 0.3.1

The GPU suite samples the moving front on black at five times across the wrap for every phosphor, checks the halo around a single bright tile, measures a reflected edge, and confirms that a magnetic pulse settles without a residual image. Unit tests cover the impulse width, energy, timing and irregular pulse intervals. A development run on the same Mac at 78% gave full-screen GPU medians of 1.91 ms for Drift, 2.29 ms for Roll and 2.73 ms for Worn out. These are single-run diagnostics with the methodology below. The cadence limit for Worn out has since been kept at 16 Hz for idle animation.

## Original 0.3.0 performance

A local A/B run compared commit `6b18d57` with version 0.3.0. Tests used Terminal 74 in Desk, RGB, 80 × 24 and a 1260 × 990 monitor canvas. The same [benchmark](../../apps/terminal/test/benchmark.mjs) ran against both versions. Each value below is the median of three run medians. Each run warmed up with four updates and measured twenty more. The row case rewrites a single character. The full case clears and rewrites all 24 rows. Later presets use strength 78%.

The GPU query and JavaScript submission interval start at the text texture upload and end at the last cabinet draw. They exclude xterm processing, any preceding Canvas work, keyboard motion, OS compositing and presentation. JavaScript duration includes API calls and possible waits. GPU elapsed time uses `EXT_disjoint_timer_query_webgl2`. Hardware clocks, scheduling and thermal state can change the results.

| Preset | Rows | Draws | JS ms | GPU ms | GPU p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0.2.0 Clean | 1 | 16 | 0.7 | 9.085 | 12.122 |
| 0.2.0 Clean | 24 | 16 | 0.7 | 11.866 | 12.118 |
| Clean | 1 | 10 | 0.3 | 1.328 | 1.460 |
| Clean | 24 | 10 | 0.2 | 1.774 | 1.832 |
| Raster | 24 | 11 | 0.3 | 2.082 | 2.241 |
| Grille | 24 | 11 | 0.3 | 2.243 | 2.306 |
| Bloom | 24 | 11 | 0.3 | 2.255 | 2.299 |
| Echo | 24 | 11 | 0.3 | 2.330 | 2.394 |
| Afterglow | 24 | 12 | 0.4 | 2.435 | 2.478 |
| Drift | 24 | 11 | 0.3 | 2.167 | 2.263 |
| Snow | 24 | 12 | 0.4 | 2.771 | 2.852 |
| Roll | 24 | 12 | 0.4 | 2.629 | 2.663 |
| Worn out | 24 | 12 | 0.3 | 2.750 | 2.834 |

The median Clean GPU interval improved by 6.8× for a single row and 6.7× for the full screen. Individual full-screen GPU medians varied from 6.376 to 12.028 ms on the old version and from 1.773 to 1.797 ms on the new one. Repeated uniform-location queries fell from 113 to zero after warmup. The new looks had no equivalents in the old terminal, so only Clean has a direct baseline. The 10× goal was not met across the application.

A separate load probe summed Electron cumulative CPU time across the browser, renderer, GPU helper and utilities. It excludes child shell CPU time. Each case ran for two seconds after settling. The values express a fraction of **one CPU core**. A fixed-rate test wrote a counter to xterm every 50 ms without physical keyboard events.

| Workload | 0.2.0 | 0.3.0 |
| --- | ---: | ---: |
| Clean, idle | 5.3% | 5.0% |
| Clean, 20 writes/s | 24.9% | 20.2% |
| Worn out, animated and no input | — | 14.4% |
| Worn out, still and no input | — | 5.4% |

These short process measurements include the running app and test instrumentation. They fluctuate more than GPU timings. Zero CRT submissions at rest do not mean zero CPU use. Use Clean, a static preset or disabled animation for quiet reading.
