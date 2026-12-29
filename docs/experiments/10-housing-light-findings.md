# Housing light · surface 0.3

The second surface iteration improved the silhouette but removed the broad housing's response to screen content. This iteration restores spatially varying colored illumination and separates glass scatter, housing light and room brightness. The material remains a simple procedural approximation; this is not a photorealistic cabinet.

## What changed

A 12 × 8 area-emitter quadrature gathers blurred emission from the curved tube into a quarter-resolution irradiance texture. Emitter position/normal, receiver orientation and distance influence the result. A strong recess term and weaker lip/secondary-face terms replace the old narrow edge spill. The receiver and secondary transport are authored approximations; no complete enclosure mesh, material BRDF or visibility solver is claimed. Glass geometry and room-reflection occlusion remain from v0.2.

“After hours” provides a deterministic 24-second moving-light scene. Selecting it sets full RGB, room 0.1 and housing light 0.8. Pause or scrub to compare the same frame with housing illumination disabled. Source time is recorded in settings; export pauses the scene. Browser callbacks paint held progressive frames, with no simulated CRT raster timing or persistence.

For a stronger move toward photorealism, the remaining work is a complete cabinet/recess geometry, material roughness and surface detail, and a richer lighting environment shared by the glass and housing. A static generated frame would still need geometry/material information to respond to changing content.

## Validation and observations

- 15 CPU optics groups, 9 color groups, 11 spatial checks and the Markdown suite passed.
- [Saved GPU comparison](../../experiments/color-lab/results/validation-20260907T195910418891Z.json): 9 color/cache cases and 11 surface cases passed. Largest surface channel error was 3.87e-06, below the 5e-5 threshold. Repeated renders, changed input and display changes exercise beam-cache reuse/invalidation.
- The spatial browser's ten comparisons and reader's six spatial/temporal comparisons passed.
- Model checks cover black emission in a dark room, separation of room light from emission, spatially local housing color and independence from glass scatter. Numerical agreement is not physical calibration.
- One local foreground observation reported 21.3 render updates/s and 7 ms CPU preparation/submission for full RGB, a 320 × 200 source, 960 × 720 output, five beam banks and 4 × 4 surface sampling. Browser: Chromium 152 on macOS, WebKit WebGL label, DPR 2. This is a brief observation, not a controlled GPU benchmark or panel-refresh measurement. Animation is capped at 24 updates/s and uses a completion fence to bound the queue. Browser UI and other validation tabs were present.

## Saved images

[Comparison gallery](../../experiments/color-lab/lighting-review.html). All inputs are authored Canvas artwork. Each capture records source time, settings and source-file hashes.

- `capture-20260907T195946236359Z`: warm light at the right edge, housing light 0.8.
- `capture-20260907T195946507216Z`: identical source and surface, housing light disabled.
- `capture-20260907T195946824536Z`: cyan light at the opposite edge, time 12 seconds.

No reference photographs, user screenshots or generated cabinet assets are included in the public package.
