# Afterlight · A reading room

Run `python3 experiments/reader/serve.py --port 8767` from the repository root and open [the reader](http://127.0.0.1:8767/experiments/reader/). No package installation is required. The [public reading room](https://joonaspihlajamaa.com/share/crt/reader/) is a static deployment of the same application.

## Using the reader

The monitor starts empty. Browse for a local `.md`, `.markdown` or `.txt` file, drop one anywhere, paste text, or select **Try a page**. Files stay in the browser; source, settings and reading position disappear on reload. File input is limited to 300 KB and pasted text to 300,000 characters. A multiple-file drop opens the first file.

Nine buttons on the dim left strip select curated environments. Green room and Amber archive use luminous phosphor text in a dark room; Paperwhite and Color terminal explore sharper terminal screens; Home computer uses a blue field and PAL composite; Workbench uses dark text on a light masked screen; Office hours is warm paper; Midnight is violet; Afterlight is a restrained modern reading surface. These are imagined combinations, not dated or calibrated hardware replicas. The 1970s-inspired looks deliberately use the available IBM-style cabinet as a visual shell.

Move to the right edge, tap **Tune**, or focus it with the keyboard for the control drawer. It contains type size, brightness (30–180%), beam softness (50–200%), brightness-dependent beam spread, room lighting, glass, RGB/Y/C/PAL signal selection and bandwidth. **Native text** bypasses the phosphor presentation. The drawer can be pinned; settings overlay the page without resizing it. Preset selection resets its controls. Auto selects Small below 620 CSS px of reading-plane width, Medium below 900, and Large above that. The resolution can also be locked with Small/Medium/Large buttons. Home computer progresses from 320 × 200 to 640 × 400 and 960 × 600; other looks reach 960 × 720. Each larger tier increases text capacity as well as raster detail. Lighting tweaks survive automatic changes. Within a tier, type size is relative to the monitor: enlargement grows the letters while preserving their source-raster footprint. A lower scale bound keeps small windows readable.

**⌘F on Mac / Ctrl+F on PC** opens Find inside the monitor. Enter and Shift-Enter step through matches; Escape closes it. The opening screen explains the platform shortcut. There is no persistent search, table of contents or bundled-document selector. Opening another document clears the previous search.

## Rendering and interaction

`markdown.mjs` creates semantic HTML. `app.mjs` measures words from that DOM layout and rasterizes the visible viewport with Canvas 2D. Native HTML remains the selection, link and accessibility layer; its text fill becomes transparent while the GPU provides visible text. Native fallback remains readable if graphics initialization fails or the context is lost.

`monitor.mjs` connects the raster to the shared `SignalGPU` and `CabinetRenderer`. RGB appearance can pass through Y/C filtering or PAL composite before GPU excitation, five brightness-dependent beam profiles, phosphor reconstruction and presentation. Source dimensions range from 320 × 200 to 960 × 720; the phosphor target is 960 × 720. Two baked cabinet fronts provide room lighting, glass and twelve-region screen-to-housing response. Dark and silver surrounds are simpler CSS frames.

**The reading plane stays flat.** Its normalized rectangle is shared by the GPU compositor and native DOM, preserving alignment of text, selection and links. The surrounding baked tube retains its curved glass appearance, but text is not projected onto that curved surface. These combinations are designed for interaction; the studio retains the fully projected source image. Cabinet lighting uses the existing coarse transport basis, without recalibration for this flat plane.

Rasterization runs when content, layout or scroll changes. GPU drawing runs when the image or controls change; there is no idle animation. This version presents a held viewport and does not simulate timestamped source playback or phosphor persistence. The earlier temporal adapter remains in `renderer.mjs` and its reference tests, independent of the current application. Reduced-motion preference disables UI transitions.

## Supported and deferred

The deliberately small Markdown subset supports headings, paragraphs, flat lists, emphasis, code, quotes, simple tables, safe HTTP(S)/mailto links and explicit section anchors. Search can span inline formatting within a block. Images become descriptions and arbitrary HTML becomes text.

Full CommonMark, nested structures, remote images, relative-link resolution, persistent reading position and full complex-script shaping in the Canvas layer remain deferred. Use Native text for documents whose shaping is unsatisfactory. Full-document measurement can still be expensive for long files; desktop numerical checks do not establish mobile performance or power use.

## Verification

Run:

```sh
node experiments/reader/test-markdown.mjs
node experiments/spatial-lab/test-model.mjs
node experiments/color-lab/test-model.mjs
node experiments/cabinet-lab/test-model.mjs
```

[Reader GPU validation](http://127.0.0.1:8767/experiments/reader/validate.html) compares all nine look configurations and beam-softness endpoints with CPU references, alongside six retained spatial/temporal adapter checks and two full-size RGB/PAL signal/excitation comparisons using the shared GPU spatial path. [Interaction checks](http://127.0.0.1:8767/experiments/reader/interaction-checks.html) exercise opening, synthetic file drop, Find, all presets, selection, 390px layout and context-loss fallback. Reload before rerunning, because the last check deliberately loses the context. Cabinet validation includes flat-plane composition for both fronts; spatial validation checks the shared reconstruction methods.

See [showcase findings](../../docs/experiments/15-reader-showcase-findings.md) and the [validation summary](results/showcase-validation-20260908.json). These checks establish declared-model agreement and browser behavior, not physical monitor fidelity or mobile hardware compatibility.
