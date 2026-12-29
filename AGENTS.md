# Afterlight

Afterlight Terminal and its shared CRT library live in this repository. Read README.md for the build and entry points. Keep the CRT runtime independent of the applications, labs and Electron.

## Version control

The user expects this project to be kept in Git. Commit coherent, completed changes after appropriate validation rather than accumulating an uncommitted project. Keep temporary outputs and local dependencies excluded; retain research provenance, authored sources and useful experiment measurements.

## Evidence and validation

Keep documented CRT behavior, proposed models, numerical agreement and physical calibration distinct. Matching the CPU reference is not proof of matching a physical monitor.

For spatial renderer changes, run `node experiments/spatial-lab/test-model.mjs`. When GPU calculations change, also run the browser lab's GPU validation and relevant comparisons. Record performance conditions and avoid interpreting CPU submission time as GPU execution time.

For temporal renderer changes, run `node experiments/temporal-lab/test-model.mjs` and the temporal browser lab's GPU validation when GPU calculations change. Keep source event timing, simulated output intervals, browser callbacks and physical panel refresh distinct.

For the reader, run `node experiments/reader/test-markdown.mjs`. Renderer changes also require `experiments/reader/validate.html` in the browser. Keep the held viewport input approximation distinct from timestamped source-frame playback. Preserve native document selection and semantics.
