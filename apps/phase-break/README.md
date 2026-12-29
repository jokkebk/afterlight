# Phase Break

A small Breakout game with two polarities. Cyan (−) balls break cyan bricks; amber (+) balls break amber bricks. Opposite polarity rebounds intact. Switch before impact to keep a chain going. Consecutive matching breaks earn multipliers up to ×5; a paddle contact or blocked brick resets the chain. Clear three sectors with three lives.

```sh
python3 tools/serve.py --port 8770
```

Open [Phase Break](http://127.0.0.1:8770/apps/phase-break/). Start explicitly, move with arrows/A/D or a pointer, use Space or **Switch polarity**, and press P/Escape to pause. On a touch screen, drag inside the game to position the paddle and tap the separate polarity button. The emulated touch viewport is tested; real phone/tablet compatibility is not established.

The display drawer switches between CRT and clean Canvas output, short/long/no persistence, two output sizes and an optional CSS surround. Sound is optional and starts only after interaction. The surround is an authored decorative frame, not a physically reconstructed cabinet. All settings are session-local.

## Ownership

- `game.mjs`: deterministic fixed-step rules, swept collisions, scoring, sectors, particles and events. No DOM, clock, audio or CRT imports.
- `paint.mjs`: Canvas drawing of game state. Independent of the CRT library. Brick symbols supplement their colors.
- `app.mjs`: host input, audio, menus, replay recording, source rasterization, scheduling, fallback and one import from `lib/crt/index.mjs`.
- `index.html` / `style.css`: application presentation and optional surround. These are not dependencies of the library.

The host simulates at 60 ticks/s and submits every produced frame. The library integrates one simulated output interval per source frame; the host draws the latest after catching up. A browser callback can contain several simulation steps. Browser stalls beyond 200 ms or more than four pending ticks pause instead of silently skipping game/source history. Blur and hidden tabs pause. Physical panel refresh and input-to-photon latency are not measured by the game.

At display initialization the current image is held for twelve source intervals to settle menu brightness. This does not advance game state. Changing display settings clears only phosphor history; game state and the input recording stay intact. Source Canvas painting/readback and byte-to-linear conversion remain CPU work. The game does not use the PAL or baked-cabinet path yet.

## Checks

```sh
node apps/phase-break/test-game.mjs
node lib/crt/test-api.mjs
```

With Playwright available, run `node tools/validate-phase-break.mjs game` while the local server is running. `PLAYWRIGHT_MODULE` may point to an installed Playwright module; `CRT_BASE_URL` may override the server. The `library` and `regressions` suites run GPU checks and save provenance with their reports. `?test` enables the explicit development harness; ordinary game URLs do not expose it.

The game harness uses a controlled browser clock to separate UI-test delays from intentional stall handling. It records inputs and independently replays them through the Node game model. It also checks life loss, victory, pause/resume, output switches, narrow layout, pointer input, unavailable WebGL and context loss. See [findings](../../docs/experiments/16-phase-break-findings.md) for measured scope and limitations.
