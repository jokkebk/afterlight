# Motion playground: beam width belongs to the deposited light

The [motion playground](../../experiments/motion-lab/README.md) adds brightness-dependent beam width and a second kind of application source: timestamped moving graphics. Four scenes make the model visible without requiring a library redesign. Existing reader and reference-lab renderer sources are unchanged.

## What this experiment established

A small bank of cached beam profiles can support content-dependent broadening. Each source cell distributes its excitation between two neighboring profiles according to drive. The five profiles retain separate exponential histories, so the deposited light keeps its original spatial shape as it fades. Choosing width from the decayed image instead would make a trail narrow as it aged. Within each fixed profile, the existing linear spatial reconstruction can still follow source-resolution temporal integration.

This is a practical five-Gaussian mixture, not an exact continuously varying Gaussian. The [saved run](../../experiments/motion-lab/results/validation-20260907T125522636695Z.json) measures both GPU implementation agreement and the separate bank approximation. On its mixed RGB fixture, the bank-versus-continuous comparison has RMSE 0.0006276 and maximum absolute error 0.005015 before display encoding. This single fixture is exploratory evidence, not an error bound over arbitrary content or a physical-fidelity score.

The width curve is illustrative: σx spans 0.18–0.65 and σy spans 0.16–0.58 source cells. Maximum RGB drive chooses a common profile; there are no independent gun currents or measured spot curves. The causal motivation is the local beam broadening catalogued as E14 in the [research](../research/02-effect-catalogue.md). Oscilloscope-like imagery does not imply a vector source: all four scenes currently feed a progressive raster.

For the reader, intensity emphasis could make selected glyphs brighter and somewhat broader. Typographic bold remains a separate source-level choice with deliberately designed letter shapes. This experiment does not alter the reader's Markdown bold rendering. A later reading comparison can evaluate subtle intensity emphasis without sacrificing semantic bold or small letter openings.

## Timing contract

The demo pulls explicitly timestamped, fixed-cadence linear RGB frames. It partitions every simulated output interval at source-frame boundaries and places each cell's excitation at its raster scan phase. The GPU operates on local source-period times, avoiding large absolute shader timestamps. A deterministic generator can recover the requested source frames even if browser callbacks are late. A live emulator queue, missing-packet policy and variable source durations are not implemented.

Source events, integrated output intervals, browser callbacks and physical panel refresh remain distinct. Multiple simulated intervals may be advanced between callbacks; only their last output is presented. Long stalls pause, and hidden tabs pause. This is not a claim of CRT impulse reproduction on a sample-and-hold panel. The zero-persistence option is an explicit held-image mode.

## Validation and cost

- Nine CPU groups pass: profile energy/variance, interval partitioning, pulse energy/boundaries, changing timestamped frames, retained trail width, fixed-beam equivalence, bank approximation, spatial energy, and packet shape/timestamp rejection.
- Six GPU cases pass: changing RGB at 60 → 50 Hz, an **active** 2 ms pulse at 75 → 144 Hz, jitter with an 80 ms tail, black input, fixed width at mismatched cadence, and held input. Every profile's interval-mean texture and the composed spatial output are compared against the independent finite-history CPU reference. The largest composed output error is 0.0000007451; largest RMSE is 0.0000001369. These are implementation checks, not physical measurements.
- Existing spatial CPU checks (11), temporal CPU groups (6), and reader Markdown checks pass.
- Existing browser validations pass: [spatial, ten cases](../../experiments/spatial-lab/results/run-20260907T125758408403Z.json), [temporal, five cases](../../experiments/temporal-lab/results/run-20260907T125557762279Z.json), and reader, six comparisons. Reader results were inspected in its visible validation report on 7 September 2026 at 12:56 UTC; the largest spatial error was 0.000003338 and largest temporal error 0.0000001789.
- Manual browser checks covered all four scenes, three palettes, independent beam/drive/decay controls, zero persistence, fixed-beam comparison, pause/step/restart, source/output-rate changes, all three computed output sizes, and PNG/manifest saving. An embedded 500 px viewport had 485 px usable content after its scrollbar and no horizontal overflow. No browser console warnings/errors were observed in the tested main demo. Context loss and reduced-motion startup have implementation paths but were not separately exercised in this run.

The saved run measured 24 GPU observations after three warmups at 192 × 120 source and 768 × 480 output. Median was **3.662 ms**, p95 **4.303 ms**, for five cached spatial reconstructions, composition and final display. Source generation/upload, temporal history updates, cache construction, readback and browser presentation are excluded. CPU submission observations are recorded separately and do not measure GPU execution. This is not an end-to-end frame-time or power claim.

Environment: this Mac's Codex in-app Chromium 152, WebGL2, GPU timer extension available, generic renderer “WebKit WebGL.” Browser-reported screen extent was 3840 × 2160 at pixel ratio 1; physical panel geometry and GPU identity were not verified. Do not compare these figures directly with earlier lab runs as if hardware state and workload were controlled.

## Visual outputs and next direction

The [saved visual review](../../experiments/motion-lab/review.html) includes the fixed-versus-widening beam study and an orbital rendering. Each PNG has a settings and source-fingerprint manifest.

The demo remains a bounded experiment. It reuses the existing spatial module and introduces only a source packet boundary and a profile-history renderer. No public package API or platform migration is required yet. Useful next visual work is a reader comparison of intensity emphasis, or a separately switchable screen-light-spread layer. Optical light spread should remain distinct from this beam-width model. Before increasing profile count or adding more full-size passes, measure the complete animation path and output-size scaling.
