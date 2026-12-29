# Afterlight · color playground

Run `python3 experiments/color-lab/serve.py` and open <http://127.0.0.1:8769/experiments/color-lab/>. Requires WebGL2 and floating-point render targets. Images stay in the browser; Download saves a PNG or settings JSON. The optional loopback-only capture button records an output image with experiment provenance.

## Capabilities

- Full sRGB, adaptive Amiga-style 32-of-4096, EGA-style 16-of-64, conventional RGBI, C64 multicolor bitmap constraints, and one-bit sources.
- Independent RGB stripe, unmasked RGB, green and amber display profiles.
- Per-gun drive-dependent spot width; monochrome uses one shared spot.
- Palette/source preview, ordered dithering, image import, output exposure, and explicit sRGB versus power-law input interpretation.
- Independent curved presentation, rounded glass, normal-dependent area-light reflections, optical light spread and screen-colored bezel illumination. “Compare bare screen” bypasses this whole presentation stage. Geometry grid and Lights out fixtures help inspect it. “After hours” adds a moving colored light, independent room brightness, glass scatter and housing illumination.

The source and display dictionaries in `model.mjs` are independent. Saved settings refer to these versioned definitions; they are not yet a portable public profile schema.

## Pipeline and model

1. Fit an image into a 4:3 aperture using browser Canvas resampling in sRGB. Transparency is composited over black. The 320 × 200 source grid deliberately has nonsquare displayed pixels. C64 uses 160 × 200 logical samples, then duplicates columns before beam reconstruction.
2. For adaptive palettes, build a histogram on the hardware RGB grid and split population-weighted median-cut boxes. Rounded centroids remain on that grid. Palette matching uses Euclidean Oklab distance; a 4 × 4 Bayer offset in encoded source RGB provides optional ordered dithering. These are modern conversion algorithms, not simulated historical software.
3. C64 chooses a global background using the most frequent nearest palette entry, then greedily selects three additional colors per 4 × 8 logical cell. Every pixel is assigned to that cell's allowed set. This respects ordinary multicolor bitmap color constraints but does not produce an executable, Koala file, sprites, raster tricks or VIC-II signal.
4. Appearance mode decodes the selected sRGB palette/values to linear light. Video-drive mode instead raises encoded values to a chosen exponent. The latter is an uncalibrated reinterpretation; Colodore already describes a decoded appearance.
5. Split each RGB channel among five normalized Gaussian beam profiles according to its excitation. On monochrome displays, use the strongest tinted channel as a common width selector. Reconstruct each bank using the existing spatial renderer's coupled stripe-mask/beam integration, then add banks in linear light.
6. Normalize striped displays by `3 / fill` to compensate their mean open area. Apply exposure and one sRGB output encoding. Peak mask/scanline light may clip on the modern display; normalization is not a measured phosphor efficiency or luminance calibration.

Beam widths and mask pitch are in source-cell units. The output is fixed at 960 × 720 and can be CSS scaled by the browser. There is no calibrated physical pitch, phosphor primary matrix, signal bandwidth, NTSC/PAL carrier, interlace, persistence or convergence. The optional curvature, glass and bezel stage is an artistic presentation model; it does not establish physical geometry or optical calibration. In particular, C64 color matching without signal decoding is only one part of its historical appearance. The EGA palette study does not reproduce its 640 × 350 mode, and the one-bit study does not reproduce Hercules timing/resolution. Green and amber tints are artistic.

The color renderer is a held-frame composition wrapper over the spatial lab. It does not change the motion lab's shared-max-RGB beam-selection model or its temporal history. Library extraction and portable JSON profiles can follow once these interfaces are exercised further.

## Glass and curvature · surface model 0.3

The surface stage follows beam/mask reconstruction and precedes final sRGB encoding. Its independent controls are `shape` (sphere or cylinder), `curvature`, `glass`, `scatter`, `bounce`, `room` and `frame`. JSON settings use `opticsModel: surface-0.3` and a separate bare-comparison flag. Surface changes reuse the existing phosphor texture. Legacy `spill` is accepted as a fallback for both `scatter` and `bounce`; omitted room brightness defaults to one. This parameter compatibility does not reproduce v0.2 housing shading. New exports name the controls explicitly.

**Geometry.** Camera rays actually intersect a 3D sphere or vertical cylinder tangent to the center plane. Coordinates use a screen half-height of one and a 4:3 physical aspect. The camera is at z=5.5; radius is `2.8 / curvature`, with an exact plane path at zero. A stable quadratic root finds the front intersection. The texture and rounded screen boundary use its x/y coordinates. Spherical surfaces curve both axes; cylinders have zero vertical normal component and straight projected vertical edges. This replaces v0.1's cross-axis 2D warp. The model is front-on perspective with an illustrative radius range, not measured device geometry or a raster-deflection calibration.

**Reflection.** The intersection normal reflects the view ray toward two soft rectangular lights in a plane in front of the display. Changing surface shape changes the reflected geometry. A Schlick-style Fresnel term (fixed normal-incidence reflectance .04) mixes the lights with ambient room reflection. There is no painted window or fixed screen-space highlight. Light extents, softness and ambient radiance are authored studio choices, not a captured environment or measured coating.

**Housing and shadows.** The frame is procedurally rendered from a flat plastic face, thin outer/inner chamfers, a separate dark recess and a rounded front opening. Its grain and shading are illustrative material terms. Camera rays outside the opening see the housing. Reflected rays are tested against a front lip plane to occlude specular light; an additional directional visibility term approximates ambient recess shading. A narrow contact-occlusion term closes the gap at the tube boundary. Phosphor emission is not multiplied by an ambient shadow. The glass geometry is genuinely 3D, while the casing is an analytic face/recess model, not a complete triangulated cabinet or a full light-transport solution.

**Light spread.** The retained 4 × 4 average downsample and separable nine-tap normalized blur redistribute up to 10% of screen light through `scatter`. Edge sampling clamps; constants and interior energy are preserved, but conservation at boundaries is not claimed. The radius uses output pixels, not physical glass units.

**Housing illumination.** A separate quarter-resolution irradiance pass gathers a 12 × 8 grid of blurred screen-emission samples. Sample positions and emitter normals follow the selected sphere/cylinder; receiver normals approximate an inward-facing recess. Cosine factors, distance falloff with a softening term, and surface-area weights give nearby colors greater influence. The recess receives the strongest contribution. Smaller exponential terms at the front lip and face approximate secondary light transport. This is coarse quadrature with an illustrative receiver, not ray-traced cabinet occlusion or an energy-conserving global-illumination solution. The screen texture is not reduced by reflected housing energy. `bounce` scales this contribution independently of `scatter`; exposure scales emitted light and its housing contribution. `room` scales external reflection, background and the fixed material illumination, leaving emission unchanged. Black input with zero room brightness yields black everywhere.

**Sampling.** Each presented pixel uses 4 × 4 camera-ray samples and bilinear sampling of the already integrated phosphor texture. This adds filtering to fine mask detail. The bare comparison bypasses presentation entirely; disabling frame, curvature, glass and scatter also yields an exact linear identity path.

No generated raster frame asset is required. A future housing texture or rendered cabinet could supply richer material detail while retaining the same geometry and lighting controls. Refraction through finite-thickness glass, separate phosphor/glass surfaces, camera pose, measured material response, true roughness integration and complete enclosure geometry remain absent. The separation of emission, reflection, spread and frame illumination follows research effects E25 and E27–E30. `tui1.png` and the user-supplied photo comparison informed visual review only; neither was copied into the public package or treated as calibration data.

## Validation

Run `node experiments/color-lab/test-optics.mjs`, `node experiments/color-lab/test-model.mjs`, `node experiments/spatial-lab/test-model.mjs`, and open `validate.html` for GPU comparisons. CPU tests cover transfer functions, palette grid/count constraints, deterministic conversion, C64 cell rules, monochrome behavior and channel-energy conservation. The browser compares six masked/unmasked color cases and three cache-reuse cases against full-support CPU spatial integrals, plus eleven surface cases against the CPU optical composition. The surface suite checks identity, sphere/cylinder intersections, reprojection, reflection angles, reflected black, colored frame spill, partial downsample blocks and filtered projection. Agreement is numerical evidence only.

## Moving light and performance

“After hours” selects full RGB, 10% room brightness and 80% housing light. It paints a deterministic 24-second colored-light loop into held progressive source frames. Play/pause and the position slider allow comparisons at an exact time. Downloads and local captures pause playback and include the displayed source time in JSON. Reduced-motion preference suppresses automatic playback; hidden documents stop advancing. This is a lighting fixture, not a CRT refresh-rate, raster scan or phosphor-persistence simulation.

Each beam bank now retains its own weight texture, invalidated by the existing spatial parameter key. Animation requests at most 24 render updates per second and polls a GPU fence before issuing the next animated frame, avoiding an unbounded draw queue. The 960 × 720 output and 4 × 4 surface sampling remain unchanged. Actual update cadence depends on browser scheduling and conversion cost; adaptive palettes may be slower.

The UI's time covers CPU beam splitting, cached-weight generation, uploads and draw submission. It excludes image sampling/palette conversion and is **not GPU execution time**. The playback update counter is a wall-clock render-submission rate, not a physical display-refresh measurement. See the [lighting findings](../../docs/experiments/10-housing-light-findings.md) for the observed conditions and saved comparisons.

## Primary sources and provenance

- Commodore, [Amiga Hardware Reference Manual, color table](https://amigadev.elowar.com/read/ADCD_2.1/Hardware_Manual_guide/node0067.html): 32 registers, four bits per RGB component, 4096 available colors. [Display-mode table](https://amigadev.elowar.com/read/ADCD_2.1/Libraries_Manual_guide/node0318.html) distinguishes 320 × 200 and 320 × 256 low-resolution modes.
- Commodore, [C64 Programmer's Reference Guide, p.127](https://www.devili.iki.fi/Computers/Commodore/C64/Programmers_Reference/Chapter_3/page_127.html): multicolor bitmap resolution and background/video-matrix/color-memory selections.
- Pepto, [Calculating the color palette of the VIC II](https://www.pepto.de/projects/colorvic/), 2017: Colodore default palette, common luma levels, brightness/contrast/saturation 50/100/50. The 16 RGB entries here are this published model's output, treated as sRGB appearance samples. This is a model with measured provenance, not a universal calibrated C64 palette. Its own approximate gamma conversion is not reapplied by this renderer.
- IBM, [Technical Reference, Options and Adapters, Volume 2](https://bitsavers.org/pdf/ibm/pc/cards/Technical_Reference_Options_and_Adapters_Volume_2_Apr84.pdf), Enhanced Graphics Adapter section: 16-of-64 graphics mode. Our smaller canvas is explicitly a palette study.
- Tandy, [Tandy 1000 Service Manual](https://ftp.oldskool.org/pub/drivers/Tandy/1000/Tandy_1000_Service_Manual.pdf): RGBI outputs and 16-color table. Our conventional RGBI lookup includes brown; analog voltage/luminance calibration is not modeled.
- Björn Ottosson, [A perceptual color space for image processing](https://bottosson.github.io/posts/oklab/): public-domain linear-sRGB-to-Oklab matrices, updated 2021-01-25.

The postcard and test chart are deterministic artwork authored in `source.mjs`. They are test content, not monitor photographs or historical screenshots.

## Static sharing

`python3 experiments/color-lab/package.py` builds `.build/color-share/` from an explicit asset list. It rewrites module paths/extensions, removes links to unpublished labs, hides local capture, and includes these notes. Rendering, uploads and downloads need no server API. This package can be served below any URL prefix. Source files and experiment results remain in this repository.
