# Experiment 01: accurate can also be faster

**Recommendation: carry forward cached coupled integration for the flat, fixed-beam spatial model.** It matched the reference much more closely than the shortcuts and had the lowest median GPU time in both measured output sizes. Keep the reference, direct integral and shortcut variants in the lab so later changes can be compared.

This does not choose the final platform or settle the whole CRT pipeline. It establishes one useful optimization: move work that depends only on display settings out of the per-frame path.

## Two-minute review

Open the [local comparison lab](http://127.0.0.1:8765) while its server is running. There are three one-click scenes:

- **Recommended · cached color:** the candidate implementation beside the CPU reference.
- **Monochrome text:** the same reconstruction without a color-selection mask, using white source excitation.
- **Stress test · tiny mask:** a deliberately undersampled mask. The left half integrates coverage; the right half uses a single mask sample. The false colors and missing detail are conspicuous.

The [run instructions](../../experiments/spatial-lab/README.md) explain how to restart the lab. The static comparison below can be reviewed without running anything.

![Reference, averaged mask and point-sampled mask on text and frequency patterns](../../experiments/spatial-lab/results/sampling-comparison.png)

This figure evaluates the three alternatives on the CPU using the declared model. It is not a photograph or a capture of the GPU benchmark. The GPU validation separately checks implementation agreement.

## Observed cost and error

Measured on this Mac in the Codex in-app Chromium browser, using its GPU timer extension. Source: 192 × 120 text/color fixture; σx 0.30, σy 0.25, triad pitch 0.90, fill 0.80, phase 0.13, alignment 0. All widths use source-cell units. Twelve timed observations follow three warmup renders per method.

| Method | GPU median, 768 × 480 | GPU median, 1536 × 960 | Linear RMSE at 768 × 480 |
|---|---:|---:|---:|
| A · Direct coupled integration | 2.226 ms | 4.819 ms | 0.00000368 |
| B · Independently averaged mask | 0.738 ms | 2.215 ms | 0.003107 |
| C · Point-sampled mask | 0.715 ms | 2.173 ms | 0.05546 |
| **D · Cached coupled weights** | **0.594 ms** | **1.956 ms** | **0.0000000228** |

These timings cover two reconstruction passes, excluding source upload, reference generation, readback, comparison UI and final display. They are not total application frame times or an FPS promise. Timing variation was substantial: D's reported p95 was 2.354 ms at 768 × 480 and 6.213 ms at 1536 × 960. With twelve observations, p95 is effectively the slowest observation. A longer sustained benchmark is needed before setting a product budget.

CPU submission time is recorded separately; a rounded 0.0 ms reflects timer granularity and little JavaScript work, not free GPU execution. The first timing draft incorrectly described submission/finish-call duration as completed wall time. The saved run uses corrected submission labels and independent GPU query measurements.

## Why D wins here

The horizontal integration weights depend on beam width, mask layout, output size and alignment. They do not depend on the source frame in this model. D computes those weights once in CPU double arithmetic, uploads them, then reuses them in the horizontal GPU pass. The vertical pass remains the same.

This also avoids repeated float cancellation in some of the direct GPU integral calculations, explaining why D agrees with the CPU reference even more closely than A. Its advantage is specific to this implementation and model, not a universal claim that lookup textures always outperform arithmetic.

Observed cache rebuilds were about 4–10 ms in the two benchmark cases. These are individual, warmup-sensitive CPU observations and are excluded from steady-state GPU timings. Resizing or changing relevant settings invalidates the cache. A production version should consider worker-based generation or a GPU precomputation pass to avoid stalls during interaction.

## What the sweep says

The sweep contains 36 cases: three output sizes (192, 384, 766 pixels wide), three triad pitches (0.45, 0.90, 1.80), two alignments (0 and 0.375), and two fixtures (text/color and frequency patterns). Beam width, mask fill and phase remain fixed.

| Method | Median of case RMSEs | Worst case RMSE |
|---|---:|---:|
| A · Direct coupled | 0.00000373 | 0.00001194 |
| B · Averaged mask | 0.007781 | 0.04473 |
| C · Point sampled | 0.1141 | 0.2637 |
| D · Cached coupled | 0.0000000180 | 0.00000261 |

The averaging shortcut loses correlation between fine source detail and mask coverage. It can look close on some text scenes, but its worst tested case had a relative L2 error of about 0.257. Point sampling produced much larger errors and saved little GPU time versus averaging in these measurements. Neither aggregate error nor visual closeness should be called a percentage of CRT fidelity.

## Validation and remaining uncertainty

Eleven CPU checks passed, including integral agreement with independent midpoint quadrature, energy conservation, mask area, black preservation, monochrome channel equality and known metric values. Ten browser GPU checks passed: both A and D against five reference fixtures. Across the separate 36-case sweep, D's largest absolute channel error was about 0.00002885.

One physical host and browser were tested. The browser reported a 3440 × 1440 screen extent and pixel ratio 1; this is browser metadata, not verified panel-native geometry. Narrow and desktop-width UI layouts and the review scenes were inspected. Both built-in and external displays remain product targets; color management, physical subpixels, output refresh and sustained performance need testing on each.

The model omits beam broadening with current, persistence, composite decoding, glass, curvature and light spread. It contains no calibration against a physical CRT. Caching remains valid only while the relevant weights are independent of source content. Current-dependent beam width is an important next challenge.

## Next experiment I would run

Add a temporal reference and a bounded-history GPU approximation using a brief pulse, a moving bar and scrolling text. Test event-energy normalization, decay at different host refresh rates, and source/display cadence mismatch. Keep the output-display limit explicit: numerical accuracy cannot make a sample-and-hold panel emit arbitrary CRT pulses.

Then add current-dependent beam width and compare a small bank of cached profiles with direct evaluation. This will test whether the useful caching result survives a more realistic spatial model. A minimal Markdown integration experiment should follow closely, since selection and search could influence the platform decision.

## Reproduction

- [Model and experiment brief](01-spatial-brief.md)
- [Raw run, all sweep cases and timings](../../experiments/spatial-lab/results/run-20260906T171339140985Z.json)
- [Lab source and run instructions](../../experiments/spatial-lab/README.md)

The original step-1 research bundle remains a snapshot. These experiments are stored separately in the project.
