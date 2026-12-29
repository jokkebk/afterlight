# Surface iteration two · 7 September 2026

User review identified pointed-looking corners from the 2D warp, a reflection disconnected from the glass geometry, and an inflated-looking frame. The supplied cylindrical/spherical photo comparison and existing `tui1.png` were reviewed as visual guides. No image asset from either reference was incorporated into the demo.

The [comparison gallery](../../experiments/color-lab/surface-v2-review.html) shows the previous/new presentation, both surface shapes on the same geometry grid, and the same room reflected in each. The [model documentation](../../experiments/color-lab/README.md) defines the implementation and limits.

## Changes

The surface shader now intersects camera rays with a 3D sphere or a vertical cylinder and projects source content through those intersections. The cylinder has straight projected vertical sides; the sphere curves both axes. Its rounded boundary is attached to the intersected surface instead of a cross-axis warp. The curvature knob maps to an illustrative radius, with a plane at zero.

Reflection uses the local surface normal to reflect the viewing ray toward soft rectangular studio lights. A front lip occludes those reflected rays. Ambient lighting has a separate, deliberately partial recess-visibility approximation and a narrow contact term. Emitted light remains distinct from this room-light shadowing. The first inspection exposed overly strong ambient occlusion; the final version retains residual ambient illumination in the recess.

The casing is rendered with broad flat matte faces, thin chamfers and a separate dark well around the screen. Its analytic face/recess model remains simpler than a mesh cabinet with measured materials. Rendering was chosen so the opening, lighting and profile controls remain related; generated housing textures could be added later. This is not full glass/refraction path tracing or photorealistic cabinet calibration.

## Validation

Eleven optics CPU groups passed, including implicit sphere/cylinder equation residuals, projection back to the original camera pixel, unit normals, cylinder vertical-normal invariance, reflection-angle agreement, linear identity, blur invariants, reflected black, color spill and finite output at both shapes' control extremes. Nine color groups, eleven spatial checks and the reader Markdown test also passed.

All six color and eight surface GPU comparisons passed in [the report](../../experiments/color-lab/results/validation-20260907T192806724157Z.json). Maximum surface absolute linear RGB error was **2.563e-6**, maximum RMSE **2.210e-7**; bare identity and dark-room black remained exact. Source/output grids included fractional quarter-resolution blur dimensions. Matching the CPU model is not physical calibration.

Existing spatial browser validation passed all ten checks; reader validation passed all six comparisons. Chromium 152 on macOS was used. Default image, maximum sphere/cylinder grids, reflected black, surface selection and captures were exercised and inspected. Earlier first-iteration screenshots remain available for comparison. No new GPU performance claim is made.

The public package retains independent source, display and optics controls. Saved settings identify `surface-0.2` and include `shape`. Source color/motion/reader renderer implementations are unchanged. The `surface-0.1` captures describe the earlier model and should not be interpreted with the new radius mapping.
