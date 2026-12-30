# Afterlight · visual studio

Seven front assemblies, built as meshes and baked for a fixed front view. Run `python3 experiments/cabinet-lab/serve.py` and open <http://127.0.0.1:8771/experiments/cabinet-lab/>. The browser uses WebGL2 with float render targets for the baked cabinet and a separate real-time mesh for its keyboard. Local images stay in the browser. The signal, excitation and phosphor stages stay on the GPU; palette conversion remains on the CPU. If required graphics capabilities are missing or the context is lost, the studio preserves a plain source preview and disables unavailable controls.

## Desk keyboards

The [keyboard mesh](../../lib/crt/cabinets/keyboard-model.mjs) uses each cabinet’s camera distance and view width. The origin of the keyboard canvas is offset below the tube. The key faces and their HTML hit regions share the same perspective projection. Each model has its own rail, colour scheme and layout. The four original designs keep a Nordic typing layout and take visual cues from their cabinets.

* Terminal 74 pairs grey-green modifiers and orange action keys with a slotted instrument rail and three lamps.
* Aster 73 uses walnut cheeks, champagne inlay, bronze louvers, a central nameplate and glossy chocolate caps.
* The 1702 has a rounded breadbin shell, a rainbow badge, horizontal ribs and a side bank of four dual-labelled function keys. In Afterlight, click Shift then F1, F3, F5 or F7 for F2, F4, F6 or F8.
* The 5153 uses a curved row profile, deep cylindrical dishes and separate function and numeric wells with raised dividers.

The [renderer](../../lib/crt/cabinets/keyboard-gpu.mjs) draws the case, recessed key wells, tapered skirts, dished tops, space bar, locating ridges, badge, vents and lamps. One indexed mesh feeds both a shadow map and a lit colour pass. Legends use a small canvas atlas. The switch displacement runs along the deck normal. With a nominal 19 mm pitch the full stroke is about 4.3 mm. These proportions and spring timings are artistic choices.

Physical keys and pointer holds share the same mechanism. It keeps short taps visible for 73 ms and settles after release. Reduced motion skips the spring. The keyboard only redraws when moving, relit, hovered, resized or rebuilt. A lost keyboard context leaves HTML buttons usable and rebuilds the mesh on restoration.

Each keyboard has a [set of recorded key sounds](../../lib/crt/cabinets/sounds/README.md). The speaker button mutes it and the slider adjusts the volume. The browser studio links sound to the visible keyboard. In the desktop app it follows the speaker control across all CRT views. The studio and desktop host each remember their own setting. Physical and on-screen keys play once on the way down and again on release. Auto-repeat and modifier latching add no strikes.

Run `node experiments/cabinet-lab/test-keyboard.mjs` to check all seven meshes and projections. [Desktop tests](../../apps/terminal/test/desktop.mjs) exercise real keyboard input and the on-screen controls. The terminal and studio share the geometry. Only the desktop application can send input to a PTY.

## Three period desks

The [switch positions and legends](../../lib/crt/cabinets/classic-keys.mjs) follow US layouts. Each keyboard is a live mesh, including the cable on the two detached keyboards. A physical key moves its corresponding cap without changing the text the operating system sends. The [desktop bindings](../../apps/terminal/README.md) adapt a few special keys to a modern terminal. The browser studio only edits its local scratchpad.

| Machine | Details used in the model | Reference views |
| --- | --- | --- |
| Lear Siegler ADM-3A | Bowed shell with blue base, integrated 59-key field, long space bar, LSi switch cover, upward-facing knob, H/J/K/L cursor arrows and optional separate 14-key pad | [Cabinet](https://commons.wikimedia.org/wiki/File:Adm3aimage.jpg) · [Keyboard close-up](https://vintagecomputer.ca/wp-content/uploads/2015/01/LSI-ADM3A-full-keyboard.jpg) · [Operator’s manual](https://deramp.com/downloads/mfe_archive/030-Terminals/LearSiegler/ADM-3A/Lear%20Siegler%20ADM3A%20operators%20manual.pdf#page=34) |
| Digital Equipment Corporation VT100 | Offset tube with rolled graphite hood, tiled badge, 83-key charcoal keyboard with polished key tops, status strip, stepped Return, PF keys and separate numeric keypad | [Three-quarter view](https://commons.wikimedia.org/wiki/File:DEC_VT100_terminal.jpg) · [Front](https://vintagecomputer.net/digital/VT100/DEC_VT100_SYSBOOT.jpg) · [Overhead view](https://deskthority.net/wiki/images/c/cd/VT100_Top.JPG) · [Key diagram](https://www.kermitproject.org/vt100-keyboard.jpg) |
| Macintosh 128K | Tall chamfered case, swept disk opening with recessed eject hole, inset six-colour badge and modular plug, 58-key M0110 with two Option keys and separate Enter | [Case and keyboard](<https://commons.wikimedia.org/wiki/File:Computer_macintosh_128k,_1984_(all_about_Apple_onlus).jpg>) · [Front](https://cdn.rrauction.com/auction/690/3483900_2.jpg) · [Keyboard](https://www.historycorner.de/CoCo3/Apple/mac128kkeyboard.PNG) · [1984 manual](https://lastin.dti.supsi.ch/VET/sys/Apple/MAC-128K/Macintosh_Manual_1984.pdf#page=92) |

**Type** uses [machine-specific lettering](../../lib/crt/cabinets/fonts/README.md). In the desktop app the [picture defaults](../../apps/terminal/README.md#machine-defaults) follow the cabinet. In the studio the picture settings stay independent for comparisons.

The VT100 and Mac use elevated, off-axis cameras. The Blender scene, screen shader and pointer mapping use the same eye height and framing. The ADM-3A apron blends into the lower shell at the rear edge so its moving switches and contrast dial share a single live mesh. The desktop dial target comes from the same projection as the key caps. The accessory pad can appear without changing the main key pitch.

The photographs guided proportions, materials and markings. The geometry is authored for the front camera. Dimensions, curvature, cable routing, key travel and [sound](../../lib/crt/cabinets/sounds/README.md) are estimates. All three use Afterlight’s own renderer and effects. The labels and lamps represent the hardware visually. No firmware, serial link or historical computer runs behind them.

### Macintosh glass and raster

Apple’s [Macintosh 128K/512K service instructions](https://vintagecomputer.net/apple/macintosh_128k.512k.pdf#page=76) specify a 177.8 × 119.4 mm raster. [Inside Macintosh, volume I](https://vintageapple.org/inside_o/pdf/Inside_Macintosh_Volume_I_1985.pdf#page=155) describes the 512 × 342 one-bit screen. The desktop could address that whole rectangle. The glass continued past it.

The profile keeps the estimated glass and the active rectangle separate. The mesh UVs, twelve emitter patches, independent white render, shader and mouse projection use the active size. The full faceplate still reflects the room. A soft spot, faint scatter and slight edge falloff are visual estimates. The terminal keeps its high-resolution sampling and variable grid. In the 80-column layout, six-dot Monaco leaves a nominal 16-pixel margin on each side.

A side light and subdued fill keep the roof matte. The ABS finish uses object-space grain for both colour and relief, independent of the size of each moulded piece. The [original keyboard connection](https://retroviator.com/apple-macintosh-128k/) used a coiled lead. The model routes its swept vinyl section out of the jack and behind the keyboard. Its length, sag and spacing are estimates.

### Rebuilding the three desks

Rebuild each with `blender --background -t 6 --python experiments/cabinet-lab/build.py -- --model dec-vt100 --samples 128`, substituting `adm-3a` or `mac-128k` for the other two. Blender 4.5.9 Cycles CPU generated the room layers and masks at 4× the profile dimensions, or 6× for the compact Mac. Twelve emitter responses per model use the original basis resolution. [Numerical comparisons](results/classics.json) measure the basis sum against a separate white-emitter render. Physical light output has not been measured. Recheck with `python3 experiments/cabinet-lab/verify-bakes.py --model adm-3a --model mac-128k --model dec-vt100 --output experiments/cabinet-lab/results/classics.json` with NumPy and Pillow installed.

## Consolidated controls

Choose a monitor in the top bar. **Keyboard** hides the desk keyboard for a larger picture. Use the arrows below the keyboard to browse scenes. **Type** focuses a native text area. Both physical and pictured keys edit the same local scratchpad. Click the glass to refocus. On-screen Shift is a one-shot modifier, Caps latches, Esc returns to the postcard and function keys pick scenes. The board layouts are original Nordic-inspired studies. Text is held in this tab, never executed, and omitted from profiles. A frame download includes whatever is on the monitor, with a transparent surround. It excludes the desk and keyboard.

Open **Tune picture** at the top right by hover, click, tap or keyboard. The panel hides after pointer exit; keyboard focus and **Pin open** keep it available. Escape or Close hides it and returns focus to the trigger. Closed controls are inert, so keyboard navigation does not enter an invisible panel. Reduced-motion preference removes its slide animation.

Button groups select the seven cabinets, the adjustable tube or bare phosphor. There are six source palettes, five display models and eleven scenes including local typing. Sliders expose dithering, beam spread, drive, exposure, room light, housing response and reflection. The adjustable tube additionally supports spherical/cylindrical geometry, curvature, glass scatter and a bezel switch. Baked cabinets retain their fitted geometry. Their light controls have wider artistic gain ranges; switching to the procedural tube clamps them to its supported range.

**Tube & finish** adds adjustable glow, edge shading, RGB separation (source pixels), wear and the four Aster effects. The new Aster dials match the printed labels. Moving scenes supply time for grain, roll and weave. RGB separation is available on all colour views. Other new controls are cabinet-specific. The bypass retains slider settings. See [measurements and model limits](../../docs/experiments/19-workstation.md).

Orbit, arcade, scrolling text and the beam study reuse the motion lab's authored source scenes. Studio playback starts paused and uses held frames. The linked **Timing study** now has the same drawer, retaining its independent timestamped-source, persistence, cadence and resolution controls. It is not a temporal stage inside the baked cabinet compositor. The linked **Reading room** offers a curated set of tint, beam, brightness and decay controls while preserving native document semantics.

PNG export and versioned JSON profiles are available. **Save profile** records the current look; **Load profile** restores it. The C64 · PAL on a 1702 button loads a shipped JSON look. RGB, separated Y/C and PAL composite can be compared independently of cabinet and source colors; see the [signal study](../signal-lab/README.md) for its model and limits. The old color page is retained as `color.html` in the shared package. The share root opens this studio; reader and timing pages are included in the same allowlisted static package.

## Research and target selection

| Look | Useful construction features | Decision |
|---|---|---|
| Commodore 1702 | Light outer shell; a large, dark stepped inset; broad lower panel, closed adjustment cover and front connectors | Built as a layered rim sweep plus separate lower-front parts |
| IBM 5153 | Light molded face; deep, asymmetric recess; three vertically arranged controls at the right | Built as a flush inset face with controls beside a sphere-fitted screen recess |
| Sony PVM M-series | Instrument-like layout, dense front controls, a different balance between tube opening and front panel | Researched as a useful later family; not built in this iteration |

The Commodore manual documents seven picture/sound controls behind the lower cover and front inputs. The closed-cover state is used here; our switch, badge, seam and connector arrangement follows the visual reference. Sources: [original Commodore user manual, archived at Zimmers](https://www.zimmers.net/anonftp/pub/cbm/manuals/monitors/1702_Monitor_Users_Manual.pdf), [front photograph on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Commodore_1702_(made_by_JVC)_front.jpg). The image was inspected in the browser; no photo pixels were copied into the assets.

IBM's Guide to Operations identifies the Color Display's power, contrast and brightness controls (printed page 3-9, PDF page 49). The recessed appearance and relative placement were checked against a front/oblique photograph. Sources: [IBM Guide to Operations, April 1984](https://www.minuszerodegrees.net/manuals/IBM/IBM_5150_Guide_to_Operations_6322510_APR84.pdf), [5153 photographs](https://ineedths.com/products/vintage-1980s-ibm-5153-monitor-personal-computer-color-display-crt-cga-graphics). The modeled control face, labels, material and small details are approximations, not a scan or mechanical drawing.

Sony's official manual provides a contrasting control arrangement including volume, contrast, phase, chroma, brightness and aperture adjustments. Its denser panel would exercise the same mount/semantic-control system with more components. [Sony PVM-20M2MD/14M2MD Instructions for Use, front-panel section](https://pro.sony/s3/cms-static-content/operation-manual/3861644051.pdf).

The numeric authoring dimensions below are **estimates chosen for these reconstructions**, not manufacturer specifications or measured visible areas. Both native appearances use an authored spherical, 4:3 tube. Nothing here establishes actual glass radii, plastic reflectance or a historical color/signal model.

| Authoring parameter | 1702 study | 5153 study |
|---|---:|---:|
| Body front rectangle | 360 × 328 mm | 360 × 300 mm |
| Tube patch | 286 × 214.5 mm | 280 × 210 mm |
| Tube center X/Y/Z | 0 / 22 / −10 mm | −17 / 4 / −8 mm |
| Sphere radius | 520 mm | 620 mm |
| Front camera distance | 1200 mm | 1200 mm |
| Camera plane extent at Z=0 | 400 × 360 mm | 400 × 360 mm |

## Asset positioning and construction

`profiles/*.json` is the authored contract: native dimensions, tube transform, geometry family, control anchors, replacement-panel mounts and allowed stretch zones. `build.py` turns the recipe into a mesh. `../../lib/crt/cabinets/assets/*/manifest.json` records the resolved recipe, camera, bake settings and authoring-script hash. `front.glb` is a real exported mesh with basic PBR material values. Procedural Blender material nodes are reproduced by the script; the GLB does not reproduce all grain/shading nodes.

Coordinates are +X right, +Y up, +Z toward the front viewer. Profile dimensions use millimetres; GLB coordinates use metres. The camera is fixed on +Z, looking toward the origin. The tube and controls have explicit transforms within the complete front. Framing includes the outer rim and feet with a margin; the tube is not assumed to be centered in the cabinet image. The back enclosure and electronics are absent.

The rim brush is a sequence of rounded-contour stations: width, height, corner radius, depth and center. Matching contour vertices form quads between stations. Flat faces retain their normals, with small geometric fillets at sharp edges. Different station centers allow an asymmetric recess. Boxes, cylinders, text and arbitrary added meshes go through the same renderer, so future cabinets need not use a sweep. The revised IBM insert keeps its control area coplanar with the face, beside the opening. A separate continuous recess ends 0.8 mm in front of the authored sphere; this avoids the glass intersections and folded corner caused by the initial constant-depth rings. The fitted lip is recomputed after aspect deformation.

For custom aspects, rebuild the geometry and rebake. The optional `--aspect` path widens the center zones while translating the outside regions; corner radii and controls outside those zones retain their size. Fonts move as objects, rather than stretching their lettering. A new tube patch is generated for the requested width and retained authored radius. This policy is suitable for these recipes, not a universal deformation system. Large changes need visual review. A 16:10 IBM-style construction proof is retained with the findings, distinct from the native model.

## Offline rendering and lighting

Blender 4.5 LTS / Cycles renders the IBM and Commodore room layers at 1600 × 1440 with a fixed front perspective, three soft area lights, low environment illumination, modeled plastic/metal and a black reflective tube. Output dithering is disabled so black coverage and zero-light responses remain exactly zero. A separate coverage mask identifies the visible screen aperture after mesh occlusion. The glass surface is an opaque reflective approximation; finite glass thickness, separate phosphor geometry and refraction are not included.

Twelve independent 4 × 3 screen regions are then illuminated at unit emission, with external lights off and the emitting tube invisible to the camera. Each response includes actual mesh visibility, direct light and up to three diffuse bounces. The resulting 400 × 360 RGB lighting images are **ray-traced offline**, rather than painted radial gradients. They cover only this shallow front assembly. Materials, studio illumination and emission scale remain authored values.

At runtime the existing color renderer supplies a linear phosphor texture. A 4 × 4 average downsample followed by regional sums measures its 4 × 3 mean colors. Those colors weight the twelve response images. The room layer, reflection contribution and screen emission are combined in linear RGB, then encoded once to sRGB. Assets are decoded from sRGB once during upload, then stored as half-float linear textures before bilinear filtering. This avoids low-radiance quantization observed with hardware sRGB texture decoding. Sixteen projected source samples per final pixel reduce mask aliasing. The stored coverage and projection share the offline camera/tube parameters.

Room brightness scales the fixed studio result; it does not move the studio lights. Housing light scales the baked response. Values above one are artistic amplification. Coarse regional averages lose within-region position and sharp highlights. Low-sample Monte Carlo rendering, independent denoising and 8-bit storage introduce additional approximation error. The independent `transport-white.png` bake lets us quantify basis-sum error separately from the regional-input approximation.

New tube geometry, cabinet parts, materials, camera or studio arrangement require new assets. Source resolution, palette, drive and application-control bindings do not require rebaking. View changes and movable non-symmetric parts would require another representation; this runtime deliberately remains a front-view compositor.

## Controls and application integration

The 1702-style power switch is functional. Three IBM-style dials demonstrate room brightness, drive and source-palette selection; the upper dial can be rebound. These assignments are playful extensions, not historical behavior. A transparent native range input occupies each projected knob anchor, preserving keyboard operation and focus feedback. Painted indicators are composed into the output image. Symmetric knob meshes do not rotate their geometry or shadows.

Mount areas describe optional replacement panels, including the 1702's lower cover. Applications should bind semantic control IDs to their own state and supported options. The palette dial demonstrates a discrete host setting; it does **not** switch source resolution. Resolution/timing integration remains separate. Local research captures record the cabinet/bake and renderer provenance. Portable looks record cabinet selection, the upper-dial binding, source identity/time, signal, display and optics settings. This is an experimental asset contract, not a stable library schema.

Animated studio scenes use deterministic held progressive frames, capped at 60 render submissions/s with a completion fence. Hidden documents stop advancing, playback starts paused, and export pauses playback. This does not simulate a CRT scan clock or persistence. Time shown in the UI is CPU preparation/submission, not GPU execution time.

## Rebuild and validate

Use an installed Blender 4.5 executable (the app bundle's `Contents/MacOS/Blender` on macOS):

```sh
blender --background -t 6 --python experiments/cabinet-lab/build.py -- --model all --samples 96
blender --background -t 6 --python experiments/cabinet-lab/build.py -- --model ibm-5153 --aspect 1.6 --stage preview --samples 32 --output .build/cabinets/aspect-proof
node experiments/cabinet-lab/test-model.mjs
python3 experiments/cabinet-lab/verify-bakes.py
```

`verify-bakes.py` needs NumPy and Pillow. Preview omits screen-response maps and is not a complete deployable package. Intermediate Blender scenes stay under `.build/`; authored recipes, final meshes, 2D assets and useful measurements are retained. No Blender installation is needed to use the browser demo.

Open `validate.html` on the local server for GPU/CPU composition and regional-mean checks. The comparison uses decoded delivered textures, camera-ray projection and final 8-bit output. Also run the spatial/color Node suites and the spatial and reader browser validations after renderer changes. Read the [findings](../../docs/experiments/11-cabinet-findings.md) for measured errors and visual comparisons. Numerical agreement is not physical calibration.

## Sharing

The color lab’s `package.py` includes this workshop at `cabinets/` and serves its shared runtime from `lib/crt/`. The browser loads only the selected model's 2D assets; the GLB is an optional download. Models are cached when switched. All renders and mesh data are authored here; reference photos and manuals are linked as research sources, not bundled into the demo.

## Portable looks · version 1

`looks/c64-pal-1702.json` is a runtime look. It is separate from the mesh-building recipes in `profiles/`. The top-level kind is `afterlight-profile`; version 1 binds the current signal and display meanings. A future incompatible model must migrate or reject older looks rather than silently reinterpret them. `profile.mjs` validates types, supported values, unknown fields, cross-field limits and finite numeric ranges before applying a look. Malformed files leave the current picture intact. Cabinets are selected from the bundled allowlist; a look cannot fetch arbitrary assets or run code.

A profile contains `name`, `cabinet`, `settings`, `signal`, `optics`, `binding` and `input`. Authored input stores a scene and time in seconds; a shipped look can use `input: {"kind":"current"}` to retain the current picture. Local-image exports store a SHA-256 fingerprint and filename. Reopen the matching local image before importing its look; image pixels are neither embedded nor uploaded. Downloads save the selected signal path even while RGB comparison is visible. Comparison overlays, playback state and drawer layout are transient UI state.

The optional new picture settings default to zero on older v1 profiles. A saved Type scene opens the current in-memory scratchpad. Profiles never include its contents. The schema is a small studio contract, not yet a generic renderer package API. Native tube dimensions and stretch zones remain in the cabinet recipes and require rebuilding assets. Reader and timing settings are still independent.

The [device benchmark](../signal-lab/validate.html) compares the GPU signal with the CPU model and reports separate GPU/CPU submission costs. Public reports can be downloaded for testing on other devices. See the [GPU findings](../../docs/experiments/14-gpu-signal-findings.md) for desktop measurements and mobile-test limits.

## Aster 73 · fictional 1970s instrument

The dedicated [Aster picture lab](../texture-lab/README.md) adds a third authored cabinet, `aster-73`, with four live effect dials, walnut surround and a champagne instrument panel. It uses the same bake contract at 1680 × 1320, with a 420 × 330 camera plane and 4 × 3 lighting basis. The builder now takes both bake dimensions from the camera profile, preserving the existing cabinets' sizes. The new front and its control bindings are original design choices, not a historical replica. The studio also offers the four primary controls. The dedicated study retains fine timing and seed options.

`CabinetRenderer.renderEncoded` optionally accepts `effects` and `time`: grain/weave precede encoded-source excitation, while texture/roll follow linear phosphor reconstruction and precede regional light measurements. Omitting effects preserves the existing path. The linear-input `render` method applies only the optional surface stage; signal noise belongs before its caller's excitation. `draw` can select background color/falloff and supports up to eight projected dial pointers. Old defaults are preserved and checked by the existing cabinet/reader comparisons.

The Aster's revised front has an inset 32 mm control strip and a narrower speaker well. Its optional `wear` manifest entry identifies a second set of room and screen-response bakes generated by `build.py --worn` and `wear.py`. `draw({wear: 0..1, ...})` blends pristine and worn RGB lighting while preserving pristine coverage; callers omitting `wear` retain the original appearance. Legacy cabinets have no new asset requirement. The Aster study saves wear in version 2 looks and migrates version 1 looks to pristine.

## Terminal 74

The optional `terminal-74` profile is a fictional 380 × 300 mm molded enclosure with a centered 318 × 238.5 mm spherical tube, recessed charcoal bezel and continuous lower moulding. A small enamel plate, green lamp, registration screws and ventilation slots match the keyboard trim. It uses the existing camera and lighting-basis contract without changing shared shaders. ELIZAI is its first consumer.

Rebuild with `blender --background -t 6 --python experiments/cabinet-lab/build.py -- --model terminal-74 --samples 96`. Check just this bake with `python3 experiments/cabinet-lab/verify-bakes.py --model terminal-74 --output .build/terminal-74-bake-validation.json`. The default rebuild/verification sets for the historical labs remain unchanged. These authored dimensions and lighting studies are not physical monitor calibration.

## Session accessories

[accessories.py](accessories.py) builds the seven terminal accessories offline with the same Cycles studio, perspective convention and material helpers as the cabinets. The camera looks along −Z, with the origin on the desk at the centre of the accessory's front edge. The script offsets the sensor for the position beside each monitor. See the [placement and physical references](../../docs/architecture/003-saved-machines.md#physical-stacks-30-december-2026).

From the repository root, rebuild the checked-in WebP plates and projected label positions with

```sh
uv run --python 3.11 --with bpy==4.5.9 --with pillow==13.0.0 python experiments/cabinet-lab/accessories.py
```

For a quick study, append `--models dec-vt100 --counts 3 --width 480 --samples 8 --dest .build/study`. The app needs only the finished assets. A full run renders six counts for each model, plus a second exposure for each VT100 and ADM-3A count with the switches engaged and lamps illuminated. The leftmost 54% of a front width in this second exposure is appended at the right of the first image. The UI masks this strip to one position and uses the same label coordinates in both states. The 1.4 front widths of the main exposure include the side walls and shadows. Allow 0.12 front widths below the contact line. Width, height and label positions in the generated projection file are expressed in front widths.

The WebP images contain no user data or rendered session titles. Keyboard focus, click targets and live labels are HTML. Check the projections with `node --test apps/terminal/test/media.test.cjs` and the assembled desks with [the terminal integration tests](../../apps/terminal/README.md).
