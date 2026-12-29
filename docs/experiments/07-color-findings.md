# Color playground findings · 7 September 2026

The color demo adds a complete static image path: browser image → source palette/constraints → explicit transfer → beam and RGB mask → linear light → sRGB output. Source and display choices are independent. The public demo is at <https://joonaspihlajamaa.com/share/crt/>; its ten-file static package is built by `experiments/color-lab/package.py` and staged in `~/koodi/jp-share/crt`.

The [lab README](../../experiments/color-lab/README.md) documents algorithms, primary sources and limits. The [saved gallery](../../experiments/color-lab/review.html) compares full RGB, Amiga-style adaptive colors, constrained C64 multicolor and an amber one-bit interpretation of the same authored picture.

## What changed

Full RGB keeps byte-exact source values before display treatment. Amiga-style conversion selects up to 32 colors on a 12-bit grid; the EGA study selects up to 16 on a 6-bit grid. C64 uses 160 × 200 logical pixels, a shared background plus three local colors per 4 × 8 cell, then duplicates columns for the common 320 × 200 reconstruction grid. Oklab matching preserves hue distinctions better than the initial luminance-weighted linear RGB metric did in the postcard's dark sky. Ordered dithering is adjustable.

The static GPU wrapper reuses spatial coupled mask/beam integration. Each RGB gun independently distributes excitation over five beam profiles. A monochrome display uses one common width for its tinted channels. Mask transmission is normalized by open area; this is a viewing convention, not calibrated efficiency. No shared spatial, temporal, motion or reader implementation changed.

Downloads work without an API. The optional local capture endpoint saves PNGs and settings/provenance; it is hidden in the public package. Uploaded originals remain browser-local. Captures record an uploaded input's name/hash, but cannot recreate it without that original. The public package contains authored code and notes only, with no uploaded image files.

## Validation and observed conditions

- Nine CPU color test groups passed: all-byte sRGB round trips, Oklab reference values, full RGB identity, palette-grid/count membership, determinism, C64 cell restrictions/doubled pixels, RGBI brown, one-bit membership, uniform adaptive inputs, explicit transfer and per-channel energy conservation/shared monochrome width.
- Six GPU color comparisons passed in [the retained report](../../experiments/color-lab/results/validation-20260907T140356269483Z.json). Sources 16 × 12, outputs 53 × 41; fractional mask phases, two transfer choices, both monochrome tints, independent color guns and black input. Maximum absolute linear RGB error **3.815e-6**, maximum RMSE **5.824e-7** against the full-support CPU spatial integrals.
- Spatial CPU suite: 11 checks passed. Existing spatial browser: all ten GPU agreement checks passed. Reader Markdown test passed; reader browser: six spatial/temporal comparisons passed, observed at 14:03 UTC.
- Browser: Chromium 152 on macOS, WebGL2. Desktop preview, 485 px content viewport (500 px iframe including scrollbar), source comparison, all six palette modes across CPU/UI checks, video-drive controls, actual file-chooser import, PNG/settings download actions and public-page controls were exercised. No browser warnings/errors were observed on the public page. This is desktop responsive testing, not physical phone coverage.
- UI timing is CPU preparation/draw submission, excluding source conversion. No new GPU performance claim is made. GPU timing should be revisited before animated color sources; this prototype rebuilds horizontal weights across five banks and copies each reconstructed bank.

Numerical agreement does not establish physical calibration. The next useful visual layer is explicit signal encoding/decoding: RGB and composite should branch before emitted-light reconstruction. NTSC/PAL carrier phase, chroma/luma separation and bandwidth can then create their own artifacts. Raster cadence, physical mask units, phosphor primaries, optics and a portable JSON schema remain later work. Faithful presets and creative overrides can share capabilities without implying that every combination was historical hardware.
