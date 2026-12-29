# Reader showcase · 8 September 2026

The reader now presents one large monitor, nine dim preset buttons on the left and the shared disappearing controls on the right. It starts without a document; Browse, drag/drop, Paste and an optional sample are available on the screen. Find is a native form inside the display, opened by ⌘F or Ctrl+F. Document semantics, links and selection are retained.

## Wider visual range

The first curation relied too heavily on modest tint and typography changes. The revised set also changes raster density, light or dark background, beam width, spread, exposure, room lighting and signal path. Green room is luminous; Amber archive is softer and warmer; Paperwhite is sharper; Color terminal uses cyan and orange; Home computer is saturated blue with composite artifacts; Workbench is a light RGB-mask screen; Office hours uses warm paper and serif text; Midnight is violet; Afterlight remains restrained. All nine are imaginative environments, not claims of exact historical compatibility.

The drawer adds a separate beam-softness multiplier (0.5–2) and extends exposure to 0.3–1.8. The multiplier adjusts both beam axes before existing width caps, independently of brightness-dependent spread. Default multiplier 1 preserves other experiments. Light surfaces need a wider vertical beam to avoid excessively dark spaces between scanlines; Office hours uses 1.3 after visual review.

A second reader review found Green room over-softened and larger windows less legible. Green now uses 480 × 360 input, softness 0.8, spread 0.55 and exposure 1.15. Typography scales with the reading-plane width (600/760/920 CSS px reference by reading tier, minimum scale 0.85), so enlarging a monitor increases physical letter size while keeping its source-raster footprint stable. Waiting-screen typography follows the same scale. The type slider reports relative size.

Reading resolution is now independent of visual character. Auto uses reading-plane width thresholds of 620 and 900 CSS px for Small/Medium/Large; manual tier buttons can lock the choice. Higher tiers add source pixels and text capacity. Home computer uses 320 × 200, 640 × 400 and 960 × 600; other looks reach 960 × 720. This is intentionally an imaginative high-resolution variant of the look, not a historical video-mode claim.

## GPU integration

Canvas rasterization still supplies source bytes. Signal processing, excitation, beam reconstruction and cabinet composition remain on the GPU. The adapter recreates source-sized resources when switching resolution, disposes old resources and cancels stale cabinet loads. It redraws on changes and has no continuous idle loop. It makes no measured end-to-end speed or energy claim.

For interaction, the compositor accepts a normalized flat reading rectangle matching the native DOM. Glass and cabinet appearance remain from the existing bake, while document text stays flat so browser selection and links line up. The default cabinet rendering path remains unchanged. This is an explicit application approximation: it is not curved text projection, and the coarse screen-to-housing transport basis has not been recalibrated for that plane.

The modern dark/silver frames use CSS, whereas IBM/Commodore fronts retain mesh-baked materials and lighting. Source raster sizes span 320 × 200 to 960 × 720 with 960 × 720 phosphor output. Current viewport input is held until changed; the old temporal reader adapter remains separately testable but is not used by the showcase. Full script shaping, long-document layout cost, device-specific performance optimization remain open work.

## Validation

On desktop Chromium 152 / WebGL 2, the reader GPU suite passed 19 comparisons: six retained adapter cases, nine curated signal/excitation configurations two beam-softness endpoints, and full-size RGB (960 × 720) / PAL (960 × 600) CPU signal/excitation comparisons with a shared GPU spatial path. Largest absolute error across the new eleven cases was 7.511 × 10⁻⁶ in linear-light values. Cabinet composition passed all fourteen sampled cases plus the region-mean check, including flat reading planes on both cabinets; worst output difference was one 8-bit level. The spatial browser suite passed ten comparisons.

The interaction harness passed 37 checks: initial empty state, Browse/drop/Paste, platform Find shortcuts, matches across emphasis, new-document search reset, enlargement growing text while preserving source pixels per letter, automatic density tiers preserving custom settings, manual tier selection, all nine presets retaining selection, native links and scrolling, rejected files, 390px layout, closing back to the waiting screen, and graphics-context fallback. These use synthetic keyboard/file events in a desktop browser; they do not automate an OS file drag or establish real phone/tablet compatibility.

Node Markdown checks, eleven spatial groups, nine color groups and eleven cabinet groups passed. Visual review covered the dark green terminal, blue composite, light Workbench and warm Office settings. The saved [summary](../../experiments/reader/results/showcase-validation-20260908.json) records scope and source hashes. Numerical agreement validates implementation of the proposed models, not physical calibration.
