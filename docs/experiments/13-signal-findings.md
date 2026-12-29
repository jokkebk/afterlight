# PAL signal and portable look findings · 8 September 2026

The studio now connects source conversion, an optional sampled signal stage, CRT light rendering and the existing baked front. **C64 · PAL on a 1702** is the first shipped runtime look. Users can change each stage independently, including intentionally ahistorical combinations, and save/reload versioned JSON settings.

The signal controls cover RGB bypass, separated Y/C, PAL composite, nominal chroma cutoff, decoder crosstalk, previous-line chroma averaging, carrier phase and color level. A separate comparison button preserves all settings while bypassing the signal stage. The new test-pattern scene makes color bleeding and false color easier to identify than in artwork alone. [Saved visual pairs](../../experiments/signal-lab/review.html) include the C64 postcard and a stronger decoder stress case.

The first implementation re-encodes the existing nonlinear RGB appearance into a four-sample-per-pixel carrier. It does not reconstruct native VIC-II voltages. The encoder, FIR filters, decoder and phase schedule are explicitly specified in the [signal notes](../../experiments/signal-lab/README.md), alongside primary research provenance. Y/C is a useful separated-channel reference; RGB comparison does not imply a historical 1702 RGB connector. The crosstalk slider interpolates decoder outputs and is an artistic control, not a physical component value.

## Evidence

- Ten CPU signal groups pass. Neutral fields remain neutral within one byte; separated color interiors retain their input within one byte; narrower bandwidth spreads color edges; fine gray detail produces false color through composite; line averaging reduces alternating-row chroma. These properties support implementation behavior, not hardware fidelity.
- Seventeen browser signal/profile checks pass, including exact rendered-frame restoration after JSON export/import, unsupported-version/range rejection without changing the picture, local-image fingerprint matching and procedural optics restoration.
- Twenty-five studio interaction checks pass, covering scene/cabinet changes, knobs, drawer pointer/keyboard behavior and a 500 px viewport.
- The existing cabinet GPU comparison passes thirteen cases within one sRGB byte of its CPU reference. Spatial (11), color (9), cabinet (11) and Markdown Node checks pass. No shader, reader renderer or temporal model changed in this step.

The [verification record](../../experiments/signal-lab/verification-20260908.json) has source hashes and report locations. The [repeatable benchmark](../../experiments/signal-lab/measurements-20260908.json) records all five measured samples after one warm-up: about 105 ms median PAL signal CPU time on Apple M3 Pro / Node 22.16 at 320 × 200. Chromium 152 showed approximately 126 ms on the postcard preset. Palette conversion, CRT preparation/submission and GPU execution are separate costs. The signal stage currently limits smooth scene playback; default playback remains paused.

## Profile boundary

`afterlight-profile`, version 1, is a validated studio format. Runtime looks (`looks/`) select shipped cabinets; mesh recipes (`profiles/`) still describe construction and require rebaking when geometry changes. Looks retain input scene/time, palette, signal, display, optics, power and upper-dial binding. An image look stores a local filename/fingerprint and requires that image to be reopened. There are no image bytes, arbitrary resource URLs, code, playback state, comparison overlays or UI layout inside a look. The reader and timing lab are still separate consumers; there is no claim of a stable universal package API.

## What this enables next

A GPU signal pass can use this CPU model as its reference and remove the present interaction/playback bottleneck. Before claiming historical fidelity, add native indexed C64 luma/chroma input and compare controlled patterns with documented real-hardware capture conditions. NTSC should be a separate encoder/decoder model, not a color tweak on PAL. Carrier/frame timing and the temporal phosphor integration should then share explicit source timestamps. None of these follow-ups is implied by the current visual match.
