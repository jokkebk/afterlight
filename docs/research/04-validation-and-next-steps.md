# Validation plan and next steps

## Evidence standard for a faithful preset

A named model is a target, not proof of fidelity. Use four release labels:

1. **Family-inspired:** technically plausible, visually guided by references.
2. **Documented:** topology, modes and specified limits match a particular model/revision.
3. **Fitted:** parameters match controlled observations of an identified physical specimen.
4. **Validated:** independent test patterns and motion sequences agree within recorded tolerances under a defined output/viewing condition.

Aging, repairs, replacement tubes and adjustments can make two examples of the same model differ. Record a specimen separately from the model family. A service-manual limit is not a typical simulation default.

## Reference acquisition

For each target, record the full model and suffix, tube identifier if available without disassembly, source machine, connection, mode, brightness/contrast settings, warm-up state, room light, viewing distance and camera setup. Record uncertainty rather than substituting an aesthetically pleasing value.

Capture separate views for chassis proportions, the unlit screen, the operating screen, fine phosphor structure, edge/corner focus, and temporal behavior. Raw or minimally processed captures are preferable. Fix camera exposure, white balance and focus across a comparison. Avoid saturation in bright phosphors. NIST describes how reflections and measurement optics can corrupt display measurements. [S16]

Photos in this repository are visual references. None is a radiometrically calibrated dataset. A rolling band in a photograph may come from camera/display timing. A halo can come from the lens. Neither should become a default tube effect without independent evidence.

## Test fixture catalogue

| Fixture | Isolates | Measurements / observations |
|---|---|---|
| Near-black staircase and gray ramp | Transfer, cutoff, clipping | Distinguishable steps, luminance curve, white balance |
| White/R/G/B dots and narrow lines at several drives | Beam profile, convergence | FWHM, centroid separation, intensity versus integrated energy |
| Same marker with changing distant white patch | Load response | Marker size/position versus load and time |
| Crosshatch and circles | Geometry and aspect | Residual position error after camera perspective correction |
| Full R/G/B fields | Purity and phosphor wear | Color contamination and spatial uniformity |
| Fine horizontal/vertical frequency sweeps | Bandwidth and line reconstruction | Direction-dependent contrast and ringing |
| Checkerboard and saturated color borders | Composite decoding | False color, dot crawl, line/field phase dependence |
| Brief pulse followed by black | Temporal emission | Decay curves with threshold and exposure interval recorded |
| Moving bar and scrolling text | Motion and host sampling | Trailing, temporal aliasing, edge clarity and latency |
| Alternating field identifiers | Interlace handling | Field order, active-line placement, timing |
| White field at multiple scales | Mask and wire visibility | Stable pitch, no output-generated false moiré |
| Moving bright corner patch | Scene lighting | Nearby frame responds locally and plausibly |
| Timestamped points and vectors | Vector source integration | Dwell/velocity response, blanked travel, endpoint energy |
| Write, wait, add, erase | Storage model | Stored state and deliberate erase behavior |

## Proposed acceptance criteria for the reader proof of concept

These are product targets to confirm in the next stage, not measured results.

- The same Markdown document remains searchable, selectable, copyable, keyboard-navigable and usable with assistive technology.
- Full-window mode loses no application area to a mandatory bezel or simulated curved border.
- Disabling motion effects yields a stable reading surface. Source animation and display effects have independent controls.
- A one-pixel source detail does not disappear unpredictably while resizing. Mask detail gracefully reduces when output sampling cannot support it.
- A neutral/bypass configuration has a tested color path. One stage must not silently apply gamma a second time.
- A static image does not grow brighter merely because the host runs at a higher refresh rate.
- The program records frame time and allocation behavior on the actual target hardware. No FPS claim is made before measurement.

Choose visual tolerances only after estimating reference uncertainty. A made-up universal error threshold would create an appearance of rigor without an empirical basis.

## Stage 2: platform experiment brief

The research does not yet select Metal, WebGL, WebGPU, or a dual implementation. Compare candidates on the same fixtures and machine, with a common source contract and reference images. Verify current API/browser support from primary documentation during that stage.

Measure support and cost for floating-point intermediate buffers, linear-light filtering, persistent history, high-DPI rendering, color management, resize behavior, texture input, field timing, and deterministic capture. For native Mac work, also examine integration with the chosen application UI. For web, the difficult product question is how semantic document content becomes a GPU-renderable image while preserving normal document interaction.

Avoid committing early to “the same shader code everywhere.” Shared equations and presets may be more valuable than a shader translation layer whose complexity has not been measured.

## Candidate contracts for stage 3

**Raster source:** sample dimensions, active rectangle, pixel aspect, signal/color encoding, timestamps, progressive/interlaced mode, field parity and optional blanking data.

**Beam-event source:** timestamped points/segments, current or deposited energy convention, dwell/speed, blanked movement. Storage sources additionally carry write/erase events.

**Device description:** tube topology, surface size, mask geometry, response curves, geometry fields, signal decoder profile, and evidence metadata.

**Viewing description:** output dimensions/scale, output color space, presentation timing, observer pose, environment and optional chassis.

**Practical overrides:** independent effect intensities and quality modes, content scaling policy, flat/full-window layout and reduced motion.

These are sketches for discussion. An application should not need every field to draw a sprite. The convenient entry point can fill defaults while the more exact interfaces remain available.

## Open questions ranked by what they change

| Priority | Question | Why it matters | Next action |
|---|---|---|---|
| 1 | Which concrete display is the first fidelity target? | Determines required source/tube behavior | Start with VT100-inspired reader or compact-Mac raster, then confirm preference |
| 1 | What actual Mac and output panel are used? | Determines timing, resolution and color limits | Inspect hardware during platform experiment |
| 1 | How will the reader retain document semantics? | Can dominate web architecture | Compare texture-source approaches with selection/search prototype |
| 1 | What is the source pixel and color contract? | Prevents double processing and wrong aspect | Define a minimal raster fixture before shader implementation |
| 2 | Which physical specimens can be observed? | Determines whether named presets can advance beyond “documented” | Find controlled datasets or access to working displays |
| 2 | What fraction of glow belongs to tube, environment and camera? | Prevents fitting the wrong system | Compare optical measurements and captures at multiple exposures |
| 2 | Which monochrome and RGB decay curves apply? | Determines trails and temporal quality | Obtain tube datasheets and pulse measurements |
| 2 | What mask pitch is resolvable at normal viewing distance? | Determines useful detail and performance | Perform high-DPI resize sweep on target output |
| 3 | Does the first release include composite decoding? | Adds source-system behavior and temporal filters | Prototype independently using paired signal fixtures |
| 3 | When should vector/storage input become public API? | Prevents overgeneralizing the first raster architecture | Preserve the conceptual branch, implement when a use case needs it |

## Continuation handoff

Read the product idea, then the groundwork and effect catalogue. Source IDs are stable. Do not treat proposed controls as implemented features or qualitative preset knobs as measured numbers. Preserve the distinction between source, device, specimen and viewing configuration. The next deliverable should be a measured platform comparison and a tiny vertical slice, rather than a large unvalidated effect collection.
