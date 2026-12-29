# CRT spatial comparison lab

An inspectable first experiment, with a CPU reference and four WebGL2 alternatives. No dependencies, build system or network assets are required.

## Run

From the project root:

```sh
python3 experiments/spatial-lab/serve.py --port 8765
```

Open [the local lab](http://127.0.0.1:8765). The server binds to the local machine only. “Export measurements” saves a timestamped JSON file under `results/` when this server is used, with a download fallback for another static host.

## Review

1. Compare B (averaged mask) with the CPU reference using the wipe and difference view. In A/B mode, moving the pointer over the image moves the split; the slider remains available for keyboard and touch use. A thin marker shows the boundary.
2. Try C (point-sampled mask), particularly on frequency patterns and low output resolutions.
3. Compare A (coupled integral) and D (cached coupled weights). They represent the same model as the reference, with different execution costs.
4. Run “Compare costs” to measure all four on the current output size. The GPU timer is distinct from CPU submission timing.
5. Run the numerical validation and approximation sweep, then export the measurements.

The preview can be rescaled by the browser. The magnifier and exported PNG help inspect the computed pixels. Tests on one browser at different render sizes do not establish results on every physical display.

## Files

- `model.mjs`: source fixtures, double-arithmetic reference, integral and metric functions.
- `gpu.mjs`: GPU stages, cached kernel weights, display conversion, timer queries.
- `worker.mjs`: off-main-thread reference calculation.
- `app.mjs`: controls, comparisons, validation, sweep and exports.
- `test-model.mjs`: independent quadrature and conservation checks. Run with `node experiments/spatial-lab/test-model.mjs` from the project root.
- [Experiment brief](../../docs/experiments/01-spatial-brief.md): model, bounds, assumptions and measurements.

The reference uses a polynomial normal-CDF approximation; the tests check its integral against independent numerical quadrature. It is not a calibrated physical display. GPU mode D caches source-independent weights: current-dependent beam width or changing geometry would require a new cache strategy.

Two RGBA32F image targets, one intermediate, a source texture and (for D) a compact weights texture are used. This prioritizes inspectability over production memory optimization. The comparison UI computes both reference and GPU images and reads data back; it is a measurement harness, not a representative game render loop.
