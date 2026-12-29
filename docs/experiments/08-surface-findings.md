# Glass and curved presentation · 7 September 2026

The color playground now has a separate surface stage after emitted-light reconstruction and before final sRGB encoding. Curvature, glass reflection, light spill and the surrounding bezel are independent controls. The bare comparison bypasses them, preserving the original output path. PNG exports contain the complete presentation; JSON settings record the optics model, controls and comparison state.

The [saved visual comparisons](../../experiments/color-lab/surface-review.html) show the same postcard bare and behind glass, a geometry grid at maximum curvature, and reflections on black input. The [lab README](../../experiments/color-lab/README.md) describes the model and its limits.

## Implementation and observations

A bounded cross-axis warp gives the image a rounded silhouette. Glass adds mild transmission loss/tint, a soft analytic window reflection and a grazing highlight. A normalized broad blur redistributes some screen light and colors the inner bezel. A black source leaves ambient reflections visible. Frame material and reflected room light are independent of source excitation.

The surface reuses the current linear phosphor texture. Adjusting its controls or output exposure does not rerun source quantization or the five beam banks. The final warp uses bilinear reconstruction and 4 × 4 subpixel samples; this softens some fine phosphor-mask detail. The original full-resolution image is available through the bare comparison.

This is an artistic presentation approximation. The curvature parameter is not a physical tube radius, glass thickness, camera angle or deflection error. Reflection is not ray traced. Blur radius is in output pixels, and bezel bounce is a local approximation rather than radiometric transport. None of these parameters is calibrated to a named monitor. The separation of emission, ambient reflection, optical spread and frame illumination follows research effects E25 and E27–E30.

## Validation

- Nine optics CPU test groups passed, including exact linear identity, symmetric nonfolding projection, aperture geometry, bilinear interpolation, blur normalization, partial downsample blocks, reflected black, color-dependent bezel spill, and finite nonnegative output at control extremes.
- Existing color CPU tests (nine groups), spatial CPU tests (eleven checks), and the reader Markdown test passed.
- All six color and six surface GPU comparisons passed in [the retained report](../../experiments/color-lab/results/validation-20260907T185244056649Z.json). Surface maximum absolute linear RGB error: **2.087e-6**; maximum RMSE: **2.016e-7**. The bare identity and dark-room black cases were exact. Sources/output textures included 32 × 24, 64 × 48, 53 × 41 and 57 × 43 to exercise partial blur blocks.
- Existing spatial browser validation: all ten checks passed. Reader browser validation: all six comparisons passed. Observed in Chromium 152 on macOS at approximately 18:54 UTC.
- Visual QA covered the default postcard, bare comparison, grid at maximum curvature, lights out with strong reflection, zero controls, bezel toggle, control changes and PNG download. Captures were inspected as images. The local narrow preview showed a single-column layout; no physical mobile-device coverage is claimed. Browser warning/error log was empty after exercising controls.

Numerical comparisons check the implemented model, not physical calibration. The first observed draw included shader compilation and showed about 237 ms of CPU preparation/submission; this is neither warmed performance nor GPU execution time. No frame-rate claim is made for this static demo.

## Sharing

The static package contains twelve files and uses a content-derived revision on module and stylesheet references to avoid mixing cached releases. Publication uses the existing `/share/crt/` prefix and additive scoped copying. The public demo processes images locally and has no required API. Existing color captures remain intact; the surface examples are additional research artifacts.
