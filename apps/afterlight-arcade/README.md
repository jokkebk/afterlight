# Afterlight arcade

[Play online](https://joonaspihlajamaa.com/share/crt/apps/afterlight-arcade/), or run `python3 tools/serve.py --port 8770` and open [the local arcade](http://127.0.0.1:8770/apps/afterlight-arcade/).

**Starward** is a Space Invaders–style moon-colony defense game with three waves, eroding shields, armored aliens, weapon pickups and three novas. **Sunskimmer** is a side-scrolling shooter with layered scenery, raiders, gun emplacements, upgrades and a carrier that arrives after 45 seconds of simulated play. The landscapes are decorative; collisions apply to enemies and bullets.

The monitor fills the page, with a small game switch and Pause / Nova / Settings controls. Settings is hidden until opened, like ELIZAI. Choose between the photo-proportioned Commodore 1702 and IBM 5153 studies. Their baked housings, curved glass, reflections and screen-driven lighting surround the timed game raster. These are authored appearance studies, not physically calibrated monitors.

## Play and settings

- Arrows or WASD move; Starward uses left/right. Hold Space to fire, X for a nova and P to pause/resume.
- Click/tap the pixel action, or press Enter/Space from the arena, to launch, resume or play again.
- Escape opens Settings and pauses the game; Escape again closes it. Gameplay remains paused until explicitly resumed. Keyboard focus stays within the native dialog while it is open.
- Point or drag inside the glass to steer. Touch starts with automatic fire; Auto fire can also be toggled in Settings. Pointer coordinates are inverse-projected through the curved tube.
- Launch, pause, game-over and victory menus use an authored bitmap alphabet inside the source image. An invisible native action target preserves Tab/Enter and touch access; focus feedback is also rasterized. Screen-reader announcements mirror the menu. The action game remains a Canvas experience.

Touch checks use emulated viewports, not physical-phone performance measurements. Browser focus loss, hidden tabs and significant scheduling stalls pause gameplay.

## Ten looks

Open Settings to select a look. Each changes the scene palette, cabinet, phosphor, beam width, persistence, surface texture, rolling illumination and room light as a set. All controls can also be adjusted independently.

| Game / look | Character | Afterglow | Rolling amplitude |
| --- | --- | ---: | ---: |
| Starward / Ion frontier | Commodore RGB, cool moon | 12 ms | 0.20 |
| Starward / Amber outpost | Warm RGB, soft beam | 32 ms | 0.34 |
| Starward / Ghost sector | IBM RGB, sharp emerald palette | 4 ms | 0.08 |
| Starward / Green room | Green monochrome, long trails | 38 ms | 0.45 |
| Starward / Amber archive | Amber monochrome, reverse roll | 40 ms | 0.32 |
| Sunskimmer / Copper horizon | Commodore RGB, copper sky | 10 ms | 0.24 |
| Sunskimmer / Glacier run | IBM RGB, sharp picture, no roll | 3 ms | 0 |
| Sunskimmer / Afterburn | Soft RGB, strong moving illumination | 26 ms | 0.42 |
| Sunskimmer / Living room | Home-computer color, textured tube | 32 ms | 0.48 |
| Sunskimmer / Paperwhite | White monochrome, quiet roll | 14 ms | 0.12 |

Rolling brightness is visible while waiting at the menu as well as during play. **Picture motion** disables it without removing the fixed texture. Reduced-motion preference disables picture motion initially. Fine-tune exposes rolling brightness, tube texture, room light, afterglow, beam spread and exposure. Afterglow's 1 ms slider position snaps to the API minimum of 2 ms; zero disables it.

The bare CRT option keeps temporal persistence and beam reconstruction; cabinet-specific phosphor tint, surface texture and roll apply with the cabinet enabled. Clean pixels uses the original RGB source with a static housing and an approximate flat placement, without CRT effects. Missing WebGL falls back to that view. Cabinet detail changes final composition between 1200 × 1080 and 1600 × 1440; the intermediate emission stays 960 × 720.

Look changes preserve the game state and pause play. The URL records the selected game and base look, not custom adjustments or a saved game. Example: [Green room](https://joonaspihlajamaa.com/share/crt/apps/afterlight-arcade/?game=invaders&look=green-room).

## Rendering and timing

`game.mjs` owns deterministic 60 Hz rules without DOM or rendering dependencies. `paint.mjs` draws the source; `menu.mjs` supplies bitmap lettering. `app.mjs` owns input, audio, menu state and scheduling. A 4% source margin protects the HUD from the curved bezel, and the source's 384 × 256 samples fill the 4:3 tube with non-square display pixels. Source painting is clipped to that inset.

Every simulated tick submits its own interval to the shared temporal CRT API. Its five-profile beam reconstruction and integrated persistence produce **linear light**. The API's optional synchronous presentation callback hands that texture to `cabinet.mjs` in the same WebGL context. There is no encoded Canvas readback or second beam reconstruction between persistence and the cabinet.

The cabinet adapter optionally maps linear luminance to green, amber or white phosphor, then applies the existing shared surface effects (tube-fixed texture and rolling gain), computes the cabinet's twelve regional lighting means, and uses the existing curved compositor. The palette and phosphor settings are artistic, not hardware calibration. PAL signal decoding, signal grain and weave are not applied by this arcade adapter.

The surface clock is independent of source-frame timestamps. Menus can redraw at up to 24 callbacks per second without advancing game ticks or phosphor history. Play draws after simulation updates. Reduced motion disables clock advancement; hidden tabs do not accumulate elapsed surface time. Surface time is capped at the effects API's 24-hour bound. Menu transitions settle twelve held display intervals without changing game state. The host pauses instead of skipping a backlog beyond four source ticks or a stall longer than 200 ms.

Browser callbacks, simulated source/output intervals and physical panel refresh remain distinct. No physical monitor calibration, GPU timing or input-to-photon claim follows from these integration checks.

## Validation and publishing

```sh
node apps/afterlight-arcade/test-game.mjs
node lib/crt/test-api.mjs
python3 experiments/color-lab/package.py
node tools/validate-arcade.mjs
```

`PLAYWRIGHT_MODULE` can point to an installed Playwright module and `CRT_BASE_URL` can override the server. `?test` enables the development harness; regular URLs do not expose it. Results include all ten looks, hidden settings and Escape handling, inverse-projected input, exact paused-state preservation, motion bypass, monochrome GPU/CPU comparisons, both game lifecycles, fallback, narrow layouts and package closure. The library GPU report checks the presentation callback against the original temporal reference.

The full static build includes isolated copies of the cabinet compositor dependency closure under this application's `runtime/`, plus the two monitors' runtime PNG bakes and manifests. `tools/package-arcade-release.py --studio-page <fresh-live-studio-html>` stages only the arcade release and its dependency closure. This keeps publication independent of unrelated changes to the live studio. Use additive copying with the existing publishing mirror's filters. `tools/validate-arcade-deployment.mjs` checks all released files by hash over HTTPS and exercises the live games.
