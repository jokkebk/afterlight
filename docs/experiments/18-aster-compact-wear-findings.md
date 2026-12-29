# Aster 73 · compact layout and cabinet wear

11 September 2026. Revision of the initial Aster study in response to laptop viewport and chassis feedback.

## Layout and geometry

The large heading/intro is removed. A 32 px header, fitted canvas and 32 px transport leave the viewport primarily to the monitor. The canvas uses available height minus 80 px, bounded by available width. Camera framing shrinks from 500 × 390 mm to 420 × 330 mm, so baked empty margins no longer consume a substantial portion of its height. Controls below the instrument remain available by scrolling or the Adjustments link.

Browser checks at 1512 × 820, 1280 × 720, 1100 × 650 and 980 × 600 confirm the canvas occupies at least 85% of viewport height, stays within the viewport and has no horizontal overflow. The actual visible chassis, excluding its transparent margins, occupies approximately 84% at 1280 × 720. This is available browser content space, not the physical panel including operating-system/app chrome. Width remains the limiting dimension for narrow windows and phones. The 390 px layout fits without cropping.

The authored body is reduced from 440 × 330 to 400 × 310 mm while retaining the same 300 × 225 mm tube. The speaker well is 31 mm wide instead of 53 mm. The 356 × 32 mm control strip sits inside the continuous gold rim, with its front at −0.8 mm and rim face at +2 mm. A 0.2 mm clearance in front of the enamel plane avoids occlusion without forming a raised plate. Labels sit beside the four 8 mm radius controls. Panel screws have been removed.

The new delivered view is 1260 × 990 and its lighting basis is 420 × 330. The mesh, projected controls, coverage and spherical-tube camera model have been rebuilt together. The Blender builder explicitly rejects aspect deformation for the Aster until its fitted recess is implemented for alternate aspects.

## Wear model

A separate 0–1 Cabinet wear control blends pristine and worn material endpoints; default 0.25. It remains independent of picture-effect presets, bypass, source and time. Wear is deterministic and reversible, with no damage accumulation. Version 2 look files include it. Version 1 files migrate to wear zero; invalid versions/values are rejected before changing state.

`experiments/cabinet-lab/wear.py` authors deterministic, finite millimetre-scale scratches, interrupted edge chips, pinpoint deposits, and grime around the knobs and speaker. The masks use world XY coordinates on the actual surfaces. Ambient occlusion adds patchy dirt in recesses. Intact patches retain their original color and roughness; roughness changes are restricted to worn patches. An earlier broad roughness/stain treatment was rejected because it read as an exposure adjustment at laptop size. The palette differs between walnut, black enamel, dark molded material, champagne metal and dial caps. Glass, print labels, geometry and phosphor emission are not altered. The worn finish is intentionally an appearance endpoint, not a calibrated number of years or a physically simulated history of handling.

Both the room layer and twelve screen-light response maps are rendered again for the worn materials. The compositor interpolates decoded linear RGB from corresponding endpoints before exposure/output encoding. Pristine alpha remains authoritative: stochastic rendering produced up to three byte levels of difference in a small number of antialiased boundary pixels, while thresholded silhouettes were identical. Keeping coverage fixed prevents the wear slider from altering the outside silhouette. Screen emission and projected coordinates remain unchanged; reflected light may change with the material response.

Appearance diagnostics on opaque housing pixels (excluding glass) show a mean encoded RGB shift of 0.0023; 96.4% of pixels stay within 0.03 per channel, while 1.4% contain changes above 0.08. The checks enforce localized contrast and stable overall brightness; they do not establish physical realism. Full wear was also inspected at a 1280 × 720 browser viewport.

Only Aster has an authored wear set in this revision. The shared compositor accepts optional wear bakes; existing cabinets load their original assets and retain their old appearance.

## Validation and bake evidence

- Fifteen effect/look CPU groups, including version 1 migration and strict wear validation, pass.
- Fifteen cabinet CPU groups pass, including framing, camera round trips, valid mesh and inset control bounds.
- Spatial, temporal, Markdown and public-library Node checks pass.
- Native Metal browser validation passes all 25 cabinet image cases and the regional-mean check. These include partial/full wear, screen-to-housing response and power off. Maximum sampled image difference against the CPU compositor is one 8-bit sRGB level (threshold three). The existing 69 effect comparisons also pass.
- Browser interaction checks cover dial/pointer/keyboard controls, resizing, wear reversibility, preset independence, version 2 saving/restoration, legacy import, graphics fallback and narrow layout. The existing spatial, temporal, motion, reader and library browser regressions are retained in the results.
- The portable bundle includes the extra 13 runtime wear images. The native shape and material provenance remain in the authored profile, builder, wear recipe, manifest, GLB and bake reports.

The pristine bake takes 51.52 seconds and the worn bake 99.92 seconds on this run: Blender 4.5.9 LTS / Cycles CPU, six threads, 96 room samples, 32 per basis, 96 for an independent white-screen emitter. These are offline bake times, not browser rendering performance. Runtime images and manifest total 1,851,300 bytes, including both material endpoints and excluding the optional mesh.

| Basis sum versus independent white-emitter bake | Pristine | Worn |
|---|---:|---:|
| Linear RGB RMSE | 0.00191362 | 0.001923346 |
| Maximum absolute linear error | 0.0691057 | 0.06940925 |
| Relative L2 error | 0.0682796 | 0.06872394 |
| Total energy ratio | 0.996914 | 0.9965633 |

These quantify sampling, denoising and storage error, not physical realism or the error of approximating arbitrary screen content with 4 × 3 region averages. Endpoint interpolation is an artistic blend, not a linear physical relationship between age and reflectance. No new full-app performance claim is made.

Reports and screenshots live in `experiments/texture-lab/results/`; asset hashes and endpoint measurements are in `experiments/cabinet-lab/results/bake-validation.json`. Run `node tools/validate-aster.mjs revision` for the viewport/wear-specific checks, `ui` for full interactions, `gpu` for numerical comparisons, and `regressions` for existing renderers. Set `CRT_HARDWARE=1` for Metal on the tested macOS host.
