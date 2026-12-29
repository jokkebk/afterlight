# Arcade · realistic monitor presentation and ten looks

The arcade now follows ELIZAI's monitor-first presentation: a full cabinet, small game switch and quiet footer, with adjustments behind a native modal Settings dialog. Escape opens settings and pauses play; closing it restores arena focus but does not silently resume. Pixel game menus remain in the source image.

The existing Commodore 1702 and IBM 5153 bakes supply the housing, mask, spherical glass geometry and twelve regional screen-light responses. These are photo-proportioned studies with authored dimensions, not calibrated monitors. The game source is inset by 4% and clipped to keep the HUD within the aperture. Its 384 × 256 source samples fill the 4:3 tube with non-square presentation pixels. Pointer input is inverse-projected using the same spherical geometry and inset; a numerical round-trip test covers both cabinets and edge/center positions.

## Preserve the temporal model

The public `createDisplay.draw()` gains an optional synchronous linear-light presentation callback. It exposes a borrowed reconstructed texture and its context/dimensions/exposure, without giving the application ownership of history or textures. Default rendering is unchanged. The arcade's cabinet adapter receives that texture in the same context, so it does not encode/read back a Canvas or run a second spatial beam reconstruction.

The existing `CabinetRenderer` accepts an optional caller-owned GPU adapter for its compositor-only path. Existing users still construct the same ColorRenderer by default. The arcade allocates and disposes its own compositor resources. The intermediate screen emission remains 960 × 720, retaining the cabinet's validated 240 × 180 downsample and 4 × 3 means path. Standard/high cabinet detail changes only the final 900 × 810 / 1200 × 1080 composition.

Optional monochrome conversion computes `.2126 R + .7152 G + .0722 B` in linear light and multiplies by the chosen green, amber or white vector. The shared surface-effects stage then adds fixed tube texture and rolling gain before the existing cabinet lighting and projection. The temporal raster's event timing and persistence equations are unchanged.

The independent surface clock can redraw held menus at up to 24 callbacks per second. It never advances game ticks or source history. Picture motion disables the moving illumination; reduced-motion preference starts with that option off. Hidden tabs do not accumulate surface elapsed time, and the clock is capped at 86400 seconds. There is no PAL decoder, signal grain or horizontal weave in this adapter. Bare output bypasses cabinet effects; clean output uses the original RGB source and a static housing with approximate flat placement.

## Looks and verification

Each game retains its original three color palettes and adds two environments. Starward adds Green room and Amber archive; Sunskimmer adds Living room and Paperwhite. Presets vary the cabinet, phosphor, beam spread, persistence, texture, roll amplitude/direction and room lighting. Five looks per game are available in Settings, with independent controls below them.

Validation includes 18 arcade/game/preset/geometry checks, the library's CPU API checks, 11 spatial, 6 temporal, 15 cabinet and 15 effects/reference groups. The public API GPU comparisons show zero error against the existing temporal reference for four persistence settings, both through the ordinary output and borrowed-texture callback; default drawing also remains unchanged after a custom presenter changes VAO/active texture state. This is implementation agreement, not physical calibration.

The 67 browser checks cover all ten looks, hidden modal controls and Escape handling, game-state preservation, monochrome GPU results against independent CPU luminance calculations, changes at fixed rolling-effect times, exact motion-off output, source/effect-clock separation, input through curved glass, lives/victory/replay, graphics failure, reduced motion, 320/390/768px layouts, and packaged asset closure. No performance claim is derived from controlled-clock headless tests or CPU submission time. GPU benchmark samples retain their original measurement scope in the library report.

The scoped release now has 62 files (about 1.55 MiB). Cabinet code dependencies and the two monitors' runtime bakes are copied beneath the arcade's own `runtime/` directory, avoiding changes to the existing live studio's compositor imports or assets. The shared public CRT library retains backward-compatible ordinary drawing for Phase Break. The publishing mirror and public HTTPS files are verified by the deployment harness; results remain under `apps/afterlight-arcade/results/`.

Public verification completed: all 62 released files matched their SHA-256 hashes over HTTPS, and 23 live checks passed, including every look, hidden Settings, both game lifecycles and absence of missing assets/browser errors. UI source revision: `b49a693`.
