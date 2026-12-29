# Afterlight · Motion playground

Four moving graphics scenes with brightness-dependent beam width, independently adjustable persistence, and timestamped raster frames. This is the next visual experiment, not a packaged library or calibrated monitor preset.

```sh
python3 experiments/motion-lab/serve.py --port 8768
```

Open [the playground](http://127.0.0.1:8768/experiments/motion-lab/). No build or dependencies are required. The server binds to loopback and serves only project experiments and documents.

## Things to try

- **Orbital:** rasterized wireframes and three moving bright marks. Adjust persistence to see the trails.
- **Ricochet:** a bouncing sprite against a quiet court. Compare short and long persistence.
- **Type in motion:** scrolling bitmap text, with a no-afterglow option at zero persistence.
- **Beam study:** identical fine strokes at five drive levels. Toggle **Compare fixed beam** to see the broadening while retaining the same excitation history.

Beam spread controls intensity-dependent width. Drive controls the source brightness before width selection. The three palettes are artistic colors. The comparison toggle uses a fixed narrow beam; it does not change source frames or persistence. Pause freezes the last integrated image, and Step frame advances one simulated output interval.

**Save frame** pauses and writes a PNG plus a JSON manifest into `results/`. The manifest records scene, timing, controls, computed output size, exposure and source fingerprints. This is a capture of rendered output, not a photograph of a physical CRT. See the [saved visual comparisons](review.html).

## Model and implementation

The source supplies `{timestamp, duration, width, height, data}` packets through a synchronous indexed `frame(k)` function. Data is finite linear RGB in [0,1], in top-to-bottom row order; alpha is ignored. This experiment assumes a fixed source rate and full active raster without blanking. It is a deterministic pull source, not yet a queued live emulator adapter. Source pixels are held for one frame. Each cell deposits energy `drive × duration` once, at its progressive scan position within that frame.

The desired width varies from σx = 0.18 to 0.65 and σy = 0.16 to 0.58 source cells as the clamped product of maximum RGB drive and beam-spread strength increases. Five Gaussian profiles span that range. A deposit splits linearly between neighboring profiles. This produces a **mixture of fixed Gaussians**, which approximates a continuously varying Gaussian; the models are deliberately compared separately.

Each profile has its own source-resolution exponential history. Width is selected from excitation before persistence: a bright wide stroke remains wide while fading. A common decay constant and linear reconstruction within each profile allow its temporal history to stay at source resolution. This avoids choosing beam width from the already-decayed image. Horizontal cached weights are built once per output size. The renderer reuses the spatial lab's integrated horizontal and vertical passes, then adds the five profile outputs in linear light and performs one display encoding.

Each simulated output interval is partitioned at source-frame boundaries. The shader receives only local times within a source period and sums the interval's emitted energy before dividing by its full duration. Zero persistence deliberately uses a continuously held latest frame instead of a limiting short pulse.

Output intervals run independently of browser callbacks. A callback can present only the last of several simulated intervals; neither source rate nor output-rate selection changes the physical panel refresh. Hidden tabs pause. Browser stalls above 250 ms or more than 12 pending output intervals pause without jumping the simulation forward. Settings and source changes clear history; fixed-beam comparison does not. Reduced-motion preference starts paused. A lost graphics context stops the preview with a reload instruction.

Supported computed sizes are 384 × 240, 768 × 480 and 1152 × 720. CSS may scale the preview; captures retain computed dimensions. The implementation supports source-size output or enlargement, and these beam bounds fit the shared spatial shader's finite support. Arbitrary downsampling, RGB masks, varying channel decay, optical bloom, geometry, interlace and live frame delivery remain outside this experiment.

## Verification

```sh
node experiments/motion-lab/test-model.mjs
node experiments/spatial-lab/test-model.mjs
node experiments/temporal-lab/test-model.mjs
node experiments/reader/test-markdown.mjs
```

Open [GPU validation](http://127.0.0.1:8768/experiments/motion-lab/validate.html) and run the six comparisons. The server saves the complete result and source fingerprints. See [findings and measurements](../../docs/experiments/06-motion-findings.md) for outcomes, regression checks and limits.

## Shared studio presentation

The timing study uses the same right-edge, keyboard-accessible drawer as the visual studio and reader. All source, beam, cadence, output-size and persistence settings are retained; choices use buttons. The temporal simulation remains independent of the held-frame cabinet view. Public Save frame downloads a PNG locally.
