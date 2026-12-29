# Phase Break and the first raster library · 9 September 2026

Phase Break is a playable Breakout variation: cyan/amber polarity determines which bricks break, consecutive successful hits increase a score chain, and three sectors share three lives. Keyboard and pointer/touch controls, pause, restart, optional sound and native Canvas fallback belong to the application. The surrounding frame is decorative CSS. It is not a baked Commodore/IBM cabinet or a calibrated monitor.

## Library extraction

`lib/crt/index.mjs` exports `createDisplay()`. A host submits opaque sRGB byte or linear-float frames with explicit source timestamps/durations, calls `draw()` after any catch-up frames, and owns its input and scheduling. The library converts color once, retains phosphor history and reconstructs the output. It imports no app or experiment code and can be copied independently. The existing spatial and motion engines moved under `lib/crt/internal/`; their old paths now re-export the same implementation. Shader equations are unchanged.

The game rules and painter have no CRT dependency. The browser harness records the actual processed inputs and replays them independently through the Node game model, obtaining the same full game state. Switching display mode/configuration preserves game state and resets only the display history. The reader and studio still use their specialized adapters; only the underlying extracted modules are shared at this stage. See the [directory decision](../architecture/001-applications-and-library.md).

This public interface currently couples one simulated output interval to each fixed-cadence source frame. It is not an asynchronous emulator queue. It does not yet expose PAL decoding, RGB masks, glass projection or the baked cabinet compositor. Those remain implemented experiments, not features implicitly inherited by the game API.

## Validation

On headless Chromium 151.0.7922.34:

- Four public-API comparisons cover no persistence and 2/12/80 ms responses. Encoded output is byte-identical to the retained linear-input engine in every comparison. Reset, timestamp rejection, use-after-disposal rejection and repeated disposal pass.
- Existing browser reference suites pass: spatial 10 comparisons, temporal 5, motion 6, and reader 19. These retain their independent reference calculations. The adapter comparison alone would not validate the shared renderer mathematics.
- The game interaction harness passes 23 checks, including keyboard and touch controls, exact replay, pause/resume and stall handling, native/CRT switching, output resizing, life loss, restart, victory, context loss, unavailable WebGL, 390px layout and source-coordinate pointer mapping. The touch viewport is desktop emulation, not real mobile hardware.
- Nine game test groups cover polarity, high-speed swept collision, paddle response, lives, sector transitions, exact deterministic replay and a continuous three-sector completion. The latter uses an automated controller with direct state access; it does not measure human difficulty or accessibility.
- API contract tests plus the existing spatial, temporal, motion, Markdown, color and cabinet Node suites pass.
- The static package initializes the game, reader, studio, color and motion pages without missing module/asset requests or JavaScript errors after the library extraction. Build output remains local.

Browser testing caught rapid launch/switch inputs being coalesced before the first simulation step. The host now queues action edges and starts its clock at the launch action. Polarity-button contents also remain stable between frames, preserving native touch targets.

## Performance conditions

The public API benchmark uses a 320 × 240 byte source, 640 × 480 output, 60 Hz source timeline, 12 ms persistence, three warm-up frames and twelve measured calls, with desktop device-pixel ratio 1. Median CPU time around `present()` is approximately 0.30 ms in the recorded run. It includes byte conversion, upload and rendering submission; it excludes game rules, Canvas painting/readback, browser composition and physical scanout.

GPU timer queries were unavailable in this headless browser. GPU execution samples and their median are therefore absent. CPU submission time is **not GPU execution time**, and these results do not establish sustained frame rate, input-to-photon latency, power use or mobile performance. The public benchmark records GPU execution separately when timer queries are available.

Game simulation and source submission run at 60 fixed steps/s. A browser callback may process several steps before presenting the latest interval. The host pauses after a stall over 200 ms or more than four pending ticks, instead of skipping source history. Blur/hidden tabs pause. Menu initialization holds the source for twelve display intervals without advancing the game, allowing initial phosphor state to settle.

## Evidence and continuation

Saved reports and source hashes: [game](../../apps/phase-break/results/game-validation.json), [public API](../../apps/phase-break/results/library-validation.json), [reference regressions](../../apps/phase-break/results/regressions-validation.json), and [static package](../../apps/phase-break/results/package-validation.json). Saved [desktop](../../apps/phase-break/results/desktop.png), [playing](../../apps/phase-break/results/playing.png) and [narrow](../../apps/phase-break/results/narrow.png) views are rendered screenshots, not CRT photographs.

Numerical agreement validates implementation of the proposed models, not physical monitor fidelity. The next reusable visual stages recommended in the [effects roadmap](../research/07-effects-roadmap.md) are bloom/scatter and RGB convergence. Integrate them independently of game rules, and revisit the reader's public adapter when held-source and optional presentation stages have concrete consumers.
