# Temporal comparison lab

From the project root:

```sh
python3 experiments/temporal-lab/serve.py --port 8766
```

Open [the local temporal lab](http://127.0.0.1:8766/temporal-lab/). The local-only server serves `experiments/` so the temporal prototype can import the existing spatial implementation.

Choose one of the three guided scenes, then press Play. “Freeze & check reference” pauses playback and compares the current integrated GPU frame with the direct CPU event-history reference. “Validate, measure & save” runs all GPU fixtures, the 42-case CPU energy sweep and a GPU timing sample, then saves JSON under `results/`.

The reading and modern-motion alternatives intentionally omit afterglow. The short-pulse alternative is an instantaneous-sampling failure case. Each scene explains what to notice.

## Validation

```sh
node experiments/temporal-lab/test-model.mjs
```

The test groups exercise many rates, intervals and sampled positions. They check event-energy conservation, direct-sum versus recurrence agreement, jitter, event boundaries and the known failure of endpoint sampling.

The browser lab requires WebGL2 and floating-point render targets. GPU timings are available only when the browser exposes the timer-query extension. The prototype uses existing spatial rendering without modifying its implementation.

Read the [experiment brief](../../docs/experiments/03-temporal-brief.md) for equations, assumptions and measurement boundaries. Numerical agreement is not evidence of a calibrated physical CRT.

The [findings](../../docs/experiments/04-temporal-findings.md) summarize the recommended implementation, saved validation and remaining limits. To regenerate the energy figure from the recorded run, use `python3 experiments/temporal-lab/make-review.py` in an environment with Pillow installed.
