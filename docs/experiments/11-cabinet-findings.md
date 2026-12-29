# Cabinet meshes and fixed-front bakes

## Outcome

Two recognizable front assemblies were recreated: a Commodore 1702 study and an IBM 5153 study. Both include the outside rim, recess, tube, lower/side control areas and visible feet. Their meshes are available as GLBs. The browser consumes camera-space 2D layers and baked screen-light responses; it does not load the mesh or a full 3D display scene.

The [workshop notes](../../experiments/cabinet-lab/README.md) contain the primary manuals, visual reference links, authored dimensions, pipeline and build commands. A Sony PVM M-series front was considered as a later third construction family. Photographs informed proportions; no photograph or generated frame image was used as a texture. These are authored appearance reconstructions, not measured historical replicas.

## Positioning and scalable construction

A cabinet owns its full front, tube transform and control/panel mounts. The native tube is not implicitly centered in the output. Recipes use millimetres with +X right, +Y up and +Z toward the viewer; the GLB uses metres with the same axes. A shared fixed-front camera has sufficient margin for the outside rim and feet.

The cross-section sweep approach works well for both a layered rim and an asymmetric recess. Flat face normals and small geometric fillets matter: averaging normals across the whole section initially made the rim look inflated. Separate mesh parts handle the control strip, cover, connectors and buttons. This preserves an escape hatch for designs that do not suit a sweep.

An authored 16:10 rebuild of the IBM-style front widened its central zones and regenerated the tube. The corner radii and 7 mm knob radii remain unchanged; the right controls translate instead of stretching. Native dimensions and curvature are retained separately in the resolved manifest. This is a construction proof, not an IBM variant claim. New geometry requires a new bake; an affine stretch of the finished image is not the recommended path.

## Lighting model and numerical evidence

Blender 4.5.9 LTS / Cycles CPU rendered the native assets with six worker threads, 96 room samples and 32 samples for each of twelve 4 × 3 unit-emission screen regions. Six maximum path bounces include up to three diffuse bounces. Room lighting uses three area lights and a low environment. All geometry, light levels, plastic roughness and grain are authored approximations. Each native full bake took 42–49 seconds in this local run; manifest timings include mask, mesh export, screen responses and an independent white-screen render. No browser GPU-time claim follows from those offline timings.

The basis captures direct and indirect light against the actual included front mesh. It omits the rest of the cabinet, internal components, finite-thickness glass and refraction. Regional input averaging is a separate approximation: a moving highlight within one region is not represented exactly.

[Offline measurements](../../experiments/cabinet-lab/results/bake-validation.json) compare the sum of twelve responses to an independent unit-white Cycles render. Relative L2 error was about 8.2% for the dark 1702 insert and 6.7% for the revised IBM study; total response-energy ratios were 0.982 and 0.985. Low-sample Monte Carlo estimates, separately denoised images and 8-bit storage are not an exact linear transport solution. These numbers exclude the error from replacing arbitrary screen detail with regional averages and do not establish physical fidelity.

[Final browser comparison](../../experiments/cabinet-lab/results/validation-20260908T071955216919Z.json): all 11 checks passed. The CPU and GPU agree within one 8-bit output level across the sampled composite points; regional-mean maximum error was 4.86e-6. The suite covers camera mapping, region orientation, room/screen separation, isolated housing response and power-off behavior. An early sRGB-texture path quantized faint light before combination. Decoding once and uploading half-float linear textures removed that discrepancy without changing the acceptance threshold.

Eleven cabinet Node groups, the eleven spatial checks, nine color groups and the reader Markdown suite passed. The spatial browser's ten comparisons and reader's six spatial/temporal comparisons also passed. Native controls, rebinding and PNG capture were exercised in the browser.

Each selected cabinet loads about 0.71–0.73 MB of runtime PNG/manifest data. The optional GLB download is separate. The two cached cabinet texture sets occupy roughly 69 MB of GPU texture storage at the current half-float resolutions, in addition to the existing CRT renderer's targets. This is an initial tradeoff, with compression/fewer basis layers left for measurement-driven optimization.

## Visual review

[Saved comparison gallery](../../experiments/cabinet-lab/review.html): native fronts on the same full-RGB authored postcard, IBM-style screen illumination enabled/disabled at the same light position, the unlit tube, and the 16:10 construction proof. JSON companions record the render settings, source time and authoring provenance.

The result is a useful mesh-to-2D authoring pipeline, rather than photorealism achieved. The historical proportions, material surface detail, glass optics and lighting-basis quality all remain candidates for refinement. The next cabinet can use an arbitrary mesh while keeping the camera, tube, control-anchor and bake contracts.

## IBM front correction · 8 September

The user supplied a clearer front photograph and two screenshots identifying a folded upper-left recess and a control strip sitting over the right bevel. The initial screen surround used planar rings at several depths; its inner lip intersected the spherical tube. The revision separates a coplanar inset face/control area from one continuous bevel whose lip follows the tube at 0.8 mm clearance. The raised control-strip box is removed, and control anchors move to the new knob-face depth. Badge colors and the indicator lens were also brought closer to the supplied photograph. The reference is used for visual proportions, not calibration.

The native mesh, mask, room layer and all twelve lighting responses were rebaked. The 16:10 construction proof now recomputes lip depth against the widened sphere rather than stretching its old depth. New checks inspect the exported GLB for positive recess/glass clearance and a flush control face beside the aperture. All eleven cabinet Node groups and browser comparisons pass; the reader browser also passed its six comparisons. The [gallery](../../experiments/cabinet-lab/review.html) retains the original IBM front beside the corrected version.
