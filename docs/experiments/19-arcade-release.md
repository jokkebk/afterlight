# Afterlight arcade · source-raster menus and public release

18 September 2026. [Public arcade](https://joonaspihlajamaa.com/share/crt/apps/afterlight-arcade/).

Starward and Sunskimmer now draw launch, pause, game-over and victory screens into the 384 × 256 source image. An authored 5 × 7 bitmap alphabet supplies headings, score and action text. Focus indication is also rasterized. The same image passes through the public CRT API or clean Canvas presentation; no visible HTML menu is composited above it. A transparent native action target and screen-reader announcement retain keyboard, pointer and touch access. Enter and Space activate from the arena; native button activation remains available.

Menu transitions reset and settle display history with twelve held source intervals while preserving the game state. They do not simulate elapsed gameplay or claim a physical monitor's pause behavior. GPU calculations and shared spatial/temporal renderer implementations did not change.

Validation: 17 deterministic game/preset checks, the public API checks and 59 browser integration checks passed. Browser coverage includes source-raster menu pixels, focused menu drawing, Enter activation, all six presets, pause-state preservation, win/loss/replay, touch and 320/390/768px layouts, graphics fallback and static packaging. Captures and hashed source provenance are in `apps/afterlight-arcade/results/`. These are implementation checks, not physical CRT calibration or GPU timing measurements.

## Scoped publication

The existing site predates several local experiments. Publication therefore used `tools/package-arcade-release.py` after the standard color-share build, with a freshly retrieved live `cabinets/index.html` supplied through `--studio-page`. The release includes 23 files: both arcade games, the Phase Break navigation target, their shared CRT library, and the live studio page with one arcade link inserted. Existing studio content and module revisions are retained; unrelated local Aster, reader and renderer updates are not part of this release.

The scoped output is `.build/arcade-release/`. It was copied additively to the existing `~/koodi/jp-share/crt/` mirror and to `r2:jp-share/crt` using the publishing mirror's `filter.txt`; no remote deletion was performed. The existing sharing inventory is updated to 99 static files / approximately 5.60 MiB.

`tools/validate-arcade-deployment.mjs` verified the SHA-256 of all 23 files over public HTTPS and passed 18 live checks: six CRT presets, both game menu/replay flows, studio navigation, normal non-test initialization and absence of missing assets/browser errors. The retained deployment report is `apps/afterlight-arcade/results/deployment-validation.json`. The authored UI source was committed as `9775fe2` before publication.
