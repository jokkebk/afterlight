# First product slice: Afterlight

The [Markdown reader](../../experiments/reader/README.md) now uses the spatial work in a real application, with an optional temporal adapter. The useful default is **Phosphor**: a flat full-window view with integrated beam reconstruction and no afterglow. **Clear** provides native browser text; **Afterglow** makes persistence available independently. Green and amber are artistic tints, not named calibrated phosphors.

## What this slice established

The source interface needed explicit dimensions. The spatial GPU and CPU reference now accept them while keeping the original experiment’s defaults. Cached spatial integration still matches the reference at non-default dimensions. A `dispose` method releases textures, framebuffers and programs when resizing requires rebuilding the source renderer.

Native HTML can remain the interaction layer while the displayed light comes from a shader pipeline. The current adapter measures text runs in the DOM and paints a source image from them. Selection, semantic headings, links, document navigation and search remain browser features or ordinary DOM operations. This is a useful prototype boundary; it is not a general HTML-to-texture solution.

Source handling deserves its own contract. A document reader does not naturally supply historical frames at a fixed source cadence. This version holds the latest viewport image over each browser interval. The temporal recurrence integrates that declared input exactly to floating-point tolerance; it cannot recover intermediate scroll positions never supplied to it. A future game/emulator adapter should accept timestamped source frames explicitly.

## Validation

- The Markdown test checks the supported syntax, HTML escaping, unsafe link rejection, image descriptions, unclosed fences and unique heading identifiers.
- All 11 existing spatial CPU checks and six temporal CPU test groups pass.
- All six reader GPU checks pass. Largest spatial absolute error: 0.000003338. Largest temporal absolute error: 0.0000001789. These are implementation agreement results before display encoding.
- The original spatial browser lab passes all ten GPU checks after the dimensional refactor. Its [saved run](../../experiments/spatial-lab/results/run-20260907T051111765011Z.json) preserves the regression evidence.
- The original temporal browser lab passes all five GPU checks. Its [saved run](../../experiments/temporal-lab/results/run-20260907T051202799864Z.json) records that check against the changed shared spatial module.
- Browser interaction checks covered built-in research loading, pasted Markdown, safe handling of raw HTML, mode/tint/type changes, section navigation, native selection and search spanning bold text. Eleven additional integration checks pass using synthetic browser file/input events: file drop, drop-target cleanup, file input, rejected files, search across emphasis, 500 px resizing and context-loss fallback. An actual OS file drag and a multi-browser/device matrix remain unverified.

The [reader validation summary](../../experiments/reader/results/validation-20260907.json) and [source fingerprints](../../experiments/reader/results/implementation-sha256.json) identify this implementation. Historical lab fingerprints remain snapshots of their original measurements; they are not silently updated to match later source changes.

## Recommended next work

Use this reader for an actual reading session before expanding the effect catalogue. The questions are concrete: is the beam profile comfortable, do tints help, does afterglow earn its cost, and is the source raster sufficiently sharp at the user’s preferred type size? Native text is available for direct comparison.

Then profile document measurement, raster upload, GPU passes and frame presentation separately on the Mac’s actual displays. The previous tiny temporal update measurements cannot stand in for whole-reader cost. Follow with reading-position persistence, richer Markdown and a timestamped source interface if motion fidelity warrants it. Physical phosphor calibration, interlace, nonlinear bloom and native packaging remain separate work.
