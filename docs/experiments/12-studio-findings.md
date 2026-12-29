# Visual studio and reading room consolidation

The main share now opens a monitor-first visual studio. It combines both baked cabinets with the procedural tube and bare phosphor view. Nine source scenes, all six source-palette modes and five display models share one control panel. Dithering, bright-beam spread, drive, output exposure, room light and reflection are available without dropdown navigation. Curvature, cylindrical/spherical geometry, scatter and bezel controls apply to the adjustable tube; cabinet geometry remains baked. Exposure scales composed cabinet light before output encoding.

The shared drawer opens from the right edge, click/tap or keyboard. It closes after pointer exit, except while dragging a control, pinned, or holding keyboard focus. Escape and the close button return focus to its trigger; hidden controls are inert. It overlays the scene without changing its geometry. Narrow screens retain a visible touch target, and reduced-motion preference suppresses the slide transition. Studio scene playback begins paused.

The timing study has the same presentation while retaining its existing timestamped simulation, source/output cadence, persistence, output resolution and fixed-beam comparison. The studio's animated sources reuse its authored scenes but remain held-frame previews. This avoids silently implying temporal fidelity in the cabinet compositor. Sharing publishes both views and the reader together. The old color experiment remains at `color.html`.

The reader's curated drawer offers Paper, Terminal and Late night presets, tint, type size, brightness, beam softness, decay, a simple surround and a subtle reflection overlay. The last two are CSS presentation treatments. They do not warp text or introduce a full cabinet mesh. Native selection, links, search and Clear fallback remain intact.

## Validation

- Cabinet compositor: 13 CPU/GPU cases pass, including added exposure cases; largest sampled difference is one output byte. [Delivered-asset comparison](../../experiments/cabinet-lab/results/validation-20260908T095350063839Z.json).
- Studio interactions: 24 checks pass, covering cabinet switching, knob binding, all scene choices, procedural limits, source comparison, focus restoration, Escape and a 500 px viewport. [Runnable harness](../../experiments/cabinet-lab/interaction-checks.html).
- Reader: all six GPU comparisons pass. The tests now exercise sigma 0.15/0.5/0.3 and decay 5/60/24 ms; largest spatial difference was 2.69e-6 and temporal difference 2.99e-7. All thirteen interaction checks pass, including search across formatting, file drop/input, narrow resizing and context-loss fallback.
- Spatial browser: ten coupled/cached comparisons pass. Cabinet, spatial, color, motion, temporal and Markdown Node suites pass.
- Browser review covered the quiet reading preset, expanded/closed studio, packaged animated sources and timing controls. Static package routing and reader document loading were checked separately from local source paths.

Numerical agreement validates these models and implementations, not physical CRT calibration. Settings exports still record experiment state; they are not yet a stable, reloadable profile format. The UI shares a small controls module while the different rendering/timing models remain explicit. There is no new end-to-end GPU performance claim.

## Next useful work

Build one complete historical signal path next: a C64 source through an initial composite encoder/decoder into the 1702 appearance study, with an RGB comparison and explicit artifact controls. That would add a new class of visual behavior to the existing palettes, phosphor and cabinet work. Begin with deterministic patterns and reference evidence, then compare real imagery. Keep PAL/NTSC timing assumptions and color calibration explicit. A small versioned, reloadable profile format should accompany that work so successful looks can be reproduced across the studio and host applications.
