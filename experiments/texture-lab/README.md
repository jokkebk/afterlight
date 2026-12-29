# Aster 73 · texture and instability study

An imaginary early-1970s picture monitor with a walnut shell, satin champagne faceplate, recessed spherical tube, speaker grille and four turned dials. Open `http://127.0.0.1:8770/experiments/texture-lab/` after running `python3 tools/serve.py --port 8770`. The visual studio links here. No build or network dependencies are needed to view the study.

The controls are deliberately quiet by default. **Off**, **Subtle** and **Exaggerated** set the four effects together; the four chassis dials and corresponding sliders adjust them independently. Drag a dial right/up to increase it; arrow keys make small changes, Shift+arrow makes larger changes, and Home/End reach the stops. At narrow widths the larger native sliders replace the dial hit targets. The dials' 0–10 travel maps quadratically onto effect amplitude to make the quiet end easier to tune.

Five authored, static sources isolate the effects: station ident, after-hours text, crosshatch, mid-gray field and color bars. Phosphor can be color, amber or green. Fine adjustments include signed roll speed, band width and the seeded pattern. Bypass preserves settings; pausing allows an exact A/B comparison. Picture export saves the complete visible instrument as PNG. Version 2 JSON looks store source, phosphor, levels, cabinet wear, effects and time, and restore paused. Version 1 looks migrate with pristine wear (zero), preserving their signal settings. Malformed or unsupported files leave the current look intact. Files remain local.

## Model and stage order

The shared `createEffects` module lives in `lib/crt/` and is exported through `lib/crt/index.mjs`. The cabinet's encoded-input path consumes it:

1. Opaque sRGB source bytes, 320 × 240, row zero at the top.
2. Horizontal weave and monochromatic grain in encoded signal coordinates.
3. Existing transfer/excitation, five beam-width bands and spatial phosphor reconstruction at 960 × 720.
4. Fixed tube gain texture and a rolling illumination envelope in linear light.
5. Regional light averages, baked housing response, curved tube projection, reflections and final sRGB encoding at 1260 × 990.

This is a **held-source appearance model**. The added animation is neither timestamped source-frame playback nor phosphor persistence. Browser callbacks request snapshots of an explicit time, at up to 30 render submissions per second. A completion fence prevents an animation queue from accumulating. Elapsed effect seconds are independent of the number of callbacks; the physical panel's refresh rate is not measured. Motion pauses on page hiding and starts paused for reduced-motion users. Resume is explicit. The supported effect clock is 0–86400 seconds, after which the host pauses; it does not silently wrap to another noise sequence.

| Control | Model | Subtle | Exaggerated |
|---|---|---:|---:|
| Texture | Fixed, two-scale, tube-coordinate gain field | 0.16 | 0.65 |
| Grain | Additive encoded-RGB amplitude, common to all channels | 0.012 | 0.085 |
| Roll | Linear-light modulation amplitude | 0.035 | 0.4 |
| Weave | Maximum displacement bound in source samples | 0.18 | 2.8 |
| Roll speed | Screen heights per second; positive goes down | 0.085 | 0.14 |
| Band width | Full envelope support as a fraction of tube height | 0.28 | 0.22 |

These are authored aesthetic parameters, not fitted physical values.

**Texture:** seeded smooth noise on 640 × 480 and 160 × 120 virtual lattices, with respective gain weights 0.26 and 0.1. They stay attached to the tube regardless of source displacement or time. Each lattice is attenuated when the effect output undersamples it. The existing cabinet's 16-sample projection filter further reduces aliasing. This is a grainy emission-efficiency approximation, not a microscopic phosphor coating, dirt texture or calibrated RGB mask. Multiplicative texture preserves black and channel ratios; monochrome remains monochrome.

**Grain:** a reproducible 32-bit integer hash supplies spatially interpolated noise; smooth interpolation between 24 noise states per simulated second makes it animate without browser-dependent random draws. Grain enters before excitation and is filtered by the existing beam model. It is an artistic signal-noise spectrum, not measured RF reception noise or film grain.

**Weave:** 72% slowly varying noise across seven vertical spans, mixed with 28% sinusoidal drift. The amplitude is bounded in source samples. Neighboring rows move coherently, without moving the tube texture or cabinet. Sampling beyond either horizontal source boundary returns black instead of wrapping or stretching an edge. The offset is a timing-error appearance approximation, not a sync recovery circuit.

**Roll:** a periodic raised-cosine band, positioned at `0.18 + time × speed` modulo one screen height. The full support is the width control. Subtracting its spatial mean (`width/2`) keeps the average linear gain at one. The wrap has continuous value and slope; positive/negative/zero speeds support down/up/stationary bands. This modulates already reconstructed light and therefore does not widen the beam with band brightness. It is an interference-inspired appearance model, separate from scan timing and camera shutter integration.

Temporal hash frame numbers, interpolation phases and bounded trigonometric/roll phases are prepared in JavaScript double precision before GPU upload. This avoids long-session phase precision loss. The GPU still uses ordinary float arithmetic and implementation-dependent trigonometric functions.

## Chassis

`../cabinet-lab/profiles/aster-73.json` and the `aster` builder in `../cabinet-lab/build.py` are the authored sources. The 400 × 310 mm front, 300 × 225 mm spherical tube, 530 mm radius and materials are fictional design dimensions. The exported `front.glb` is a real mesh in metres. Geometry includes the full outside rim, shallow side enclosure, screen recess, louvers, control panel, screws, feet, knobs and knurling. It does not model the rear housing or internal electronics.

The browser uses a fixed-view bake rather than a live orbiting 3D scene. Rotationally symmetric knobs retain baked lighting; their pointers are drawn dynamically in the compositor. Four semantic controls are projected from the same camera and mesh anchors. The compositor now supports up to eight dial pointers while preserving the previous cabinets' defaults.

Blender 4.5.9 LTS / Cycles CPU renders the room layer at 96 samples and twelve 4 × 3 regional screen-light responses at 32 samples. A separate white-emitter bake measures basis-sum error. The authored build and manifest retain provenance. Wood nodes are reproduced by the builder; the GLB includes basic PBR materials, not the full procedural wood shader. Runtime assets total approximately 1.85 MB (both material endpoints), excluding the optional mesh. Rebuild with:

```sh
blender --background -t 6 --python experiments/cabinet-lab/build.py -- --model aster-73 --samples 96
blender --background -t 6 --python experiments/cabinet-lab/build.py -- --model aster-73 --samples 96 --worn
```

## Verification

```sh
node experiments/texture-lab/test-model.mjs
node experiments/cabinet-lab/test-model.mjs
python3 experiments/cabinet-lab/verify-bakes.py
node tools/validate-aster.mjs ui
node tools/validate-aster.mjs revision
node tools/validate-aster.mjs gpu
node tools/validate-aster.mjs regressions
```

The Python bake verifier needs NumPy/Pillow. Browser automation needs Playwright; set `PLAYWRIGHT_MODULE` if it is not at `.build/node_modules/playwright/index.mjs`. `CRT_BASE_URL` overrides the loopback server. `validate.html` also runs the standalone GPU comparison interactively.

The CPU/GPU tolerance is 0.00025 absolute RGB (less than 0.064 of an encoded 8-bit level for the signal stage). The reference uses JavaScript doubles; GPU floating-point arithmetic and sine implementations can differ. Validation covers zero-cost bypass, extreme clock values, reverse roll, both stages at multiple sizes, texture feedback rejection, repeat snapshots and disposal. Results report CPU submission time and GPU timer-query time separately; unavailable GPU timers remain null. Browser tests at a 390 px viewport do not establish physical-phone performance.

See [findings](../../docs/experiments/17-aster-findings.md) for results and limits.

## Research provenance

- [Extron: ground-loop inhibitors and isolators](https://www.extron.com/Ground-Loop-Inhibitors-and-Isolators/prodsubtype-45) documents hum bars that scroll vertically through an image. Our envelope, speed and gain are artistic choices.
- [Extron: interfacing with stability](https://www.extron.com/article/adsp) describes horizontal image position in relation to sync timing. Our coherent displacement field approximates a visible symptom, not that circuitry.
- [Existing effect catalogue](../../docs/research/02-effect-catalogue.md): E06 noise, E07 sync jitter, E21 mask structure, E34 observation effects. Tube-fixed gain texture is an additional appearance approximation.

The Aster is imaginary; no historical model photograph, drawing, logo or texture was copied. All source pictures and chassis geometry were authored for this project. CPU agreement, bake agreement and visual plausibility remain distinct from physical calibration.

## Compact chassis and material wear

The large introduction has been replaced by a 32 px header. On wider layouts the canvas is sized to the smaller of the available width and viewport height minus 80 px. Its camera framing leaves only a small margin around the feet and rim. The transport fits below it; all other controls remain below the fold, reached by the header's Adjustments link. Width-constrained/mobile layouts continue to fit without cropping.

The 400 × 310 mm chassis retains its 300 × 225 mm tube, with a narrower 31 mm speaker well. The control strip is now 356 × 32 mm, wholly inside the gold trim, with a front plane at −0.8 mm behind the rim's +2 mm face. Labels sit beside 8 mm radius knobs; the bolt-on panel screws are removed. The original 58 mm tall panel and oversized camera margins no longer apply.

Cabinet wear ranges from pristine (0) to well used (1), with a lightly used default of 0.25. `wear.py` builds a second material endpoint: deterministic millimetre-scale scratches, interrupted edge chips, pinpoint deposits, and patchy grime around controls and the speaker. Intact areas keep their original color and roughness; roughness changes are restricted to the marks. Ambient occlusion adds localized dirt in recesses. Glass, emitting pixels, labels and geometry are unchanged. The room image and all twelve screen-response maps are rebaked with those materials. The compositor blends their decoded linear RGB responses, keeps the pristine coverage alpha, then performs normal lighting and output encoding. This is an interpolation between authored appearances, not a physically measured age or a simulation of accumulated damage. It does not represent phosphor burn-in, persistence or noisy reception.

This first material-wear set is authored for the Aster. The shared cabinet compositor supports the optional pair of bakes, so other monitors can receive material-specific aging later. Cabinets without a wear endpoint retain their existing rendering and asset loads. `--worn` writes `worn-room.png`, twelve `worn-basis-*.png` files, an independent `worn-transport-white.png`, and `wear-bake.json`; the pristine GLB and manifest remain authoritative for geometry.

See [compact-layout and wear findings](../../docs/experiments/18-aster-compact-wear-findings.md) for current measurements. The initial release findings describe the preceding chassis revision.
