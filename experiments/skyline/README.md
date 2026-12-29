# Night Shift

Originally tested on 29 December 2026 at 168f49e. Desktop and web now share the [skyline codec](../../apps/terminal/skyline.mjs) and [picture reader](../../apps/terminal/card-image.mjs). This directory supplies fixtures, degradation tests and a standalone reader. [Sharing instructions](../../apps/terminal/README.md#share-a-machine).

## A skyline you can read back

Keep the complete monitor and leave the keyboard out. Draw a city using the cabinet's own character generator, beam and effects on a fixed native grid. Give the VT100 and Mac extra space between columns and extend the roofs to fill the glass. The picture demonstrates the selected effects at a fixed instant. The requested signal, view and grid are saved separately in the code so a dense working grid cannot destroy the artwork.

Six buildings have four windows per floor and twelve data floors. Each window is a space or a #. The letters above and below are decoration. Only synthetic text enters the rendering pass.

* 212 bits describe the format marker, model, signal or custom dimensions, grid policy or exact size, colour, stop, strength, motion, view, line graphics, snow rate, custom base, previous stop, mix strength and 17 optional controls. An unused value distinguishes an absent control from an explicit zero. This prototype covers the tested built-in and custom configurations. Future schema changes need explicit versioning and fixtures.
* A 16-bit CRC brings the record to 228 bits. Twelve shortened Hamming blocks each take 19 bits and add five parity bits. Interleave them across the 288 windows so that neighbouring errors land in different blocks. A fixed alternating pattern breaks up long runs. Each block corrects one wrong window. A checksum catches many remaining errors.
* The reader uses brightness, never OCR or exact pixel values. It samples central patches using measured cabinet coordinates, tries both polarities and a bounded set of contrast thresholds, and checks the decoded model against the template. The crop retry assumes small symmetric trims of a 1280-pixel source. It has no general alignment detector. Only the pixel scanner reads the degraded copies. The original metadata serves as a separate test oracle.
* Treat any decoded settings as an import proposal. The app bounds image dimensions and byte sizes, requires a unique validated candidate across all trials, checks for metadata disagreement and offers to apply the settings. Normal terminal paste continues independently. Do not execute anything. A checksum detects accidental damage and provides no authentication.

## Original measurements

A private macOS pasteboard kept 4/4 original Afterlight files byte-identical through direct public.png reads. Reconstructing an NSImage via TIFF and bitmap PNG removed the machine metadata from 4/4. Writing NSImage offered TIFF on the tested Mac. The general clipboard was untouched. [Chrome also documents re-encoding PNGs](https://developer.chrome.com/docs/web-platform/unsanitized-html-async-clipboard?hl=en).

The full record test uses seven cabinets and five settings per cabinet. Test the default, Worn out at 100%, Snow at 100%, a varied custom mix and a custom mix with all 17 sliders at their maxima. The last two carry a 1088 × 540 signal, 129 × 39 grid, Focus view and disabled motion and line graphics. Capture at 1.75 s. Use the web bundle's font path. These are development fixtures on one Mac, with one base colour per cabinet. They cover neither all valid configurations nor external messaging services.

| Path | Exact records | Rejections |
| --- | ---: | ---: |
| AppKit bitmap round trip | 35/35 | 0 |
| PNG rewritten without metadata | 35/35 | 0 |
| JPEG quality 70 at 960, 640, 480, 320 and 240 px width | 175/175 | 0 |
| JPEG quality 50 at 160 px | 31/35 | 4 |
| JPEG quality 50 at 120 px | 11/35 | 24 |
| Trim 2 or 8 px on all sides | 70/70 | 0 |
| Trim 24 px on all sides | 29/35 | 6 |

The final test recovered no wrong settings. All 21 earlier calibration and short-format skyline controls were rejected. Initial full-width art on every 80-column model lost two extreme Aster JPEGs even with contrast retries. Widening only VT100 and Mac kept the framing and improved readability. These examples informed the design, so repeat on unseen configurations before release.

## Integration checks

The production reader anchors its sampling to the calibrated cabinet height as well as width. On the same fixtures, 35/35 passed the 24-pixel symmetric crop check using Sharp. A separate Chromium canvas run restored 105/105 records from PNGs stripped of metadata and JPEGs at 480 and 240 px. These results cover the tested full-frame images and symmetric trims.

Next, use corners or roof landmarks to locate the skyline independently of the picture boundary. Test screenshots with margins, off-centre crops and real share paths. Test colours, sparse overrides, special modes and a broad negative corpus. Keep original PNG metadata for fidelity. No shell text, session names or local paths belong in either channel.

## Reproduce

Use the repository's [web build](../../apps/terminal/README.md#browser-demo) and installed Electron. The test scripts use Node and Sharp from the local .build/node_modules directory. Install Sharp there if needed. Start from the repository root on macOS, with WEB pointing to the absolute path of a fresh local web build.

```sh
ROOT="$PWD"
mkdir -p .build
cd "$(mktemp -d "$ROOT/.build/skyline.XXXXXX")"
"$ROOT/apps/terminal/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron" "$ROOT/experiments/skyline/render.cjs" "$WEB"
swift "$ROOT/experiments/skyline/paste.swift" "$PWD"/*.png
node "$ROOT/experiments/skyline/test.mjs"
node "$ROOT/experiments/skyline/read.mjs" bitmap-dec-vt100_max.png
```

The harness adds the fixture generator to its own temporary copy of the web bundle and uses an isolated Electron profile. The optional Swift step creates a unique pasteboard and writes the two round trips in the current directory. Run it once in the new output directory. The test also checks each single-window error position against all 35 records. Use the reader on local experiment files only.
