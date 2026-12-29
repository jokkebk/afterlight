# Temporal persistence: findings and recommendation

Use interval-integrated emission with a small persistent GPU state for the first renderer. Keep the direct event-history CPU implementation as its numerical reference. Offer an explicit no-afterglow mode for reading. We can evaluate this declared model without marching a simulated beam through millions of tiny time steps.

This is an implementation decision for a single-exponential model, not a claim that a particular CRT has been reproduced. The [brief](03-temporal-brief.md) defines the equations and assumptions.

## Three comparisons to review

Launch the [temporal lab](../../experiments/temporal-lab/README.md) and use the numbered scene buttons. Each scene starts paused on a useful frame; press **Play comparison** to see motion.

| Scene | What to look for | Product implication |
| --- | --- | --- |
| Stable reading | Scrolling bitmap text with short persistence versus a continuously held source | Keep a deliberate reading mode without afterglow. At the default matched cadence, these can look very similar; that is a useful outcome. |
| Retro motion | The longer trail left behind a moving bar | Persistence should be independent of curvature, chassis and other optional effects. |
| Short-pulse stress | Large differences between interval integration and sampling only at its end | Instantaneous sampling is an unreliable default for short emission pulses. |

The cadence selector changes the simulation's output intervals. It does not change the physical monitor refresh rate. **Freeze & check reference** compares the current integrated frame with the direct CPU calculation.

## Why integration matters

![Energy recovered across simulated output cadences](../../experiments/temporal-lab/results/energy-cadence.png)

For one 2 ms pulse at a fixed raster position and phase, endpoint sampling recovers about 13.4% of reference energy at 60 Hz and 144.0% at 90 Hz. A higher output cadence does not monotonically fix aliasing. These percentages describe this fixture and phase, not all CRT content or displays.

Interval integration recovers 100% to numerical precision across the seven tested output cadences. Across all 42 CPU energy cases (two fixtures, three decay constants, seven output rates), the largest relative difference from the direct reference is 2.37 × 10⁻¹⁵. This checks preservation of modeled linear light before exposure, clipping and display encoding; it does not establish perceptual equivalence on a modern panel.

## Validation and cost

The [saved run](../../experiments/temporal-lab/results/run-20260906T190353028792Z.json) records the browser environment, fixtures, metrics and individual GPU timing observations. The [source fingerprints](../../experiments/temporal-lab/results/implementation-sha256.json) identify the measured implementation.

| Check | Result |
| --- | --- |
| CPU temporal tests | Six groups passed: recurrence/reference agreement, jitter, energy, endpoint failure, boundary events and pulse recovery |
| Existing spatial tests | All 11 passed; spatial implementation unchanged |
| GPU agreement | All five fixtures passed, including an active short pulse and mismatched source/output cadences |
| Largest GPU absolute error | 0.0001711 in the short-pulse fixture, below the provisional 0.001 threshold |
| Largest GPU RMSE | 0.00002449, below the provisional 0.0001 threshold |
| GPU temporal update | Median 0.0573 ms; p95 0.6827 ms; 24 samples at 192 × 120 |

The browser reports Chromium 152, WebGL2 and the generic renderer name “WebKit WebGL.” The physical GPU model was not identified. Timer queries measure GPU execution of the temporal update only. The sample range was approximately 0.050–0.795 ms, so this is an exploratory cost measurement with substantial variation, not a frame-time guarantee. Spatial reconstruction, display, uploads, readback and browser scheduling are excluded.

The GPU keeps two alternating state textures and one interval-mean texture. Fixed linear spatial reconstruction and a common decay response permit this history to stay at source resolution. The displayed image is 576 × 360. A different ordering or state representation may be necessary for nonlinear bloom, varying phosphors or current-dependent spot shape.

## Limits and next product slice

The prototype uses progressive scanning without blanking, a single uncalibrated decay constant, and a two-second loop that resets history. It does not establish long-running floating-point time stability. There is no interlace, measured multi-component decay, electrical load or physical panel calibration. Browser playback can skip presenting intermediate simulated intervals. Exposure clipping and a sample-and-hold display also limit how faithfully modeled light reaches the viewer.

The next useful slice is the actual Markdown reader: feed document content into the spatial pipeline, make reading and retro presentation selectable, and evaluate scrolling, resizing, text selection and search. This will expose integration and usability constraints earlier than adding more decorative effects. Keep the two reference labs as regression tools while extracting only the renderer interfaces the reader needs. Native Mac implementation and calibrated historical presets remain later decisions.
