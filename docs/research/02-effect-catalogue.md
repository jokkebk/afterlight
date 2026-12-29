# Effect catalogue and proposed controls

All controls below are **design proposals**, not an implemented API or calibrated values. Mechanism confidence refers to the cause, not its magnitude. Sources are in [05-sources.md](05-sources.md). Every effect should support zero contribution or a documented bypass. A historical preset may lock coherent combinations while an application override can relax them.

## Reading the catalogue

- **Core:** a normal part of forming the selected display's image.
- **Conditional:** depends on the signal, display construction, settings, or environment.
- **Fault/event:** deliberately degraded operation, aging, or a transient.
- **Observation:** introduced by the camera, viewer, or modern output display.

Coordinates use **source samples**, **tube millimeters or normalized tube extent**, and **output pixels** explicitly. Time uses seconds internally, with milliseconds or microseconds in a UI. Use FWHM or sigma consistently for beam width. For a Gaussian, `FWHM ≈ 2.355 σ`.

## Signal and timing

| ID / effect | Cause and visible signature | Proposed controls and cheaper approximation | Applicability / evidence | Diagnostic |
|---|---|---|---|---|
| E01 Bandwidth softness | Limited video response softens detail along the scan direction | `lumaBandwidthMHz`, `rgbBandwidthMHz`, active-line duration. Cheap: horizontal kernel in source coordinates | Core/conditional, [S04,S13] | Vertical bars at several frequencies |
| E02 Chroma bleed | Lower chroma detail spreads colored boundaries | `chromaBandwidthMHz`, group delay. Cheap: separate luma/chroma blur | Composite/Y-C paths, [S13] | Saturated edges against gray |
| E03 Cross-color | Fine luma detail decodes as color | Encoder phase, chroma subcarrier, decoder filter. Cheap: pattern-aware approximation | Composite only, [S08,S13] | Fine monochrome checker / zone pattern |
| E04 Cross-luminance / dot crawl | Chroma leaks into luminance | Decoder type, phase sequence, line/field history | Composite only, [S08] | Static saturated color boundaries over time |
| E05 Ringing / edge enhancement | Signal filtering emphasizes or overshoots transitions | `edgeGain`, kernel/ringing period in µs. Cheap: bounded unsharp kernel | Conditional, PVM aperture correction [S08] | Single vertical step edge |
| E06 Noise and interference | Noise enters signal or circuits | Amplitude relative to signal, spectrum, seed, line/time correlation. Cheap: correlated procedural noise | Fault/environment, [S07,S13]; exact spectrum unmeasured | Black/gray fields, repeated deterministic run |
| E07 Sync jitter / horizontal displacement | Timing errors move line starts or affect lock | RMS displacement in µs, correlation time, slow drift. Cheap: per-line offsets | Fault/event. Proposed approximation, [S07,S13] | Grid, compare coherent motion versus random pixels |
| E08 RF ghosting / echo | Delayed received signal adds a displaced copy | Echo delay in µs, attenuation, phase. Cheap: delayed horizontal sample | Optional signal hypothesis; specific receiver evidence still needed | Isolated edge, echo spacing constant in time units |
| E09 Interlace | Fields address alternating line positions at different times | Field order, field timestamps, parity and active origin | Core for interlaced sources, [S02] | Alternating fields with moving vertical edge |
| E10 Raster gaps | Finite beam width leaves darkness between traces | Beam FWHM / line spacing and row reconstruction | Core raster behavior, [S04] | Horizontal lines at multiple intensities |
| E11 Overscan and blanking | Selected active picture extends beyond the visible opening | Four independent crop margins, active start/end, retrace blanking | Conditional, [S02,S08] | Border and corner markers |
| E12 Retrace lines / lost lock | Normally hidden beam movement becomes visible | Event gate, retrace path, intensity and duration | Fault mode; not a healthy default. Specific fault model pending | Explicit event fixture, zero output while normally blanked |

## Beam, phosphor, and light

| ID / effect | Cause and visible signature | Proposed controls and cheaper approximation | Applicability / evidence | Diagnostic |
|---|---|---|---|---|
| E13 Spot profile and focus | Finite beam footprint determines strokes and local resolution | `spotSigmaX/YMm`, profile exponent, smooth focus field. Cheap: generalized Gaussian | Core, [S03,S04] | Dot/line patterns at center and corners |
| E14 Local beam broadening | Brighter excitation widens a feature | `spotWidthVsDrive` curve. Cheap: intensity-dependent width | Conditional magnitude, established mechanism [S04] | Isolated stroke stepped in drive at fixed surrounding load |
| E15 Load-dependent geometry | Electrical regulation links beam demand to raster size | Load filter, `sizeVsLoad`, recovery time, optional line-local state | Conditional, [S03,S08]; model proposed | Same small marker while remote bright area changes |
| E16 Drive / brightness limiting | Drive response or current limiting changes output | Transfer LUT, total-current limit, response/recovery time | Circuit-dependent, [S08]; universal ABL behavior not assumed | Equal local patch at different total screen loads |
| E17 Tone response / cutoff | Gun transfer determines near-black and midtone output | `cutoff`, `driveGain`, transfer LUT or gamma, per-channel gains | Core, [S05] | Gray ramp, black patches, white balance |
| E18 Phosphor color | Emission spectrum determines monochrome hue / RGB primaries | Chromaticities or fitted color transform with output gamut handling | Core, [S01,S04] | Measured primary/white patches, not photo RGB |
| E19 Persistence and afterglow | Excitation continues emitting after the beam passes | Response curves per channel/component, thresholds and units | Core, highly tube-dependent [S01] | Short pulse with temporal measurement |
| E20 Color-changing decay | Different components decay at different rates | Multiple response components with different emission colors | Specific phosphors, e.g. RCA P7 [S01] | Same excitation sampled at multiple delays |
| E21 Phosphor mask / grille texture | Color selection structure and phosphor spacing | Layout, physical pitch, aperture coverage, phase, output filter | Color only, [S04,S07,S10] | Macro reference plus resize/rotation sweep |
| E22 Damper-wire shadows | Grille support wires intercept beam energy | Tube-coordinate positions, effective width, attenuation | Selected aperture-grille tubes, [S07] | Uniform white field |
| E23 Convergence error | Beams fail to register the same feature | Smooth 2D displacement per gun, in tube units | Color, usually slight on adjusted sets [S07] | White crosshatch at multiple locations |
| E24 Purity / magnetic landing | Beam reaches unintended phosphor | Spatial excitation-mixing field and optional time dependence | Color, environment/fault [S07] | Separate R/G/B full fields |
| E25 Screen light spread | Display-internal optical/secondary effects raise neighboring darkness | Measured PSF, narrow/broad weights and radii | Conditional; cause partition unresolved [S15,S16] | Small bright patch, black surround, controlled optics |
| E26 Phosphor wear / burn-in | Sustained use changes local output efficiency | Persistent wear map, channel response. Cheap: static attenuation map | Aging mode, source-specific calibration pending | Uniform fields, independent from current image history |

## Geometry, events, and surroundings

| ID / effect | Cause and visible signature | Proposed controls and cheaper approximation | Applicability / evidence | Diagnostic |
|---|---|---|---|---|
| E27 Deflection geometry | Residual pincushion, barrel, skew, linearity and focus errors | Bounded warp/displacement field, independent of glass | Conditional, [S03,S07] | Grid and circles with camera perspective corrected |
| E28 Tube surface and viewing angle | A curved emitting surface changes perspective | Surface radius/shape, camera pose, physical aspect | Optional scene, [S03,S07]; rendering proposal | Same grid at known viewpoints |
| E29 Glass reflection / tint | Faceplate transmission and reflected room light alter contrast | Transmission color, thickness proxy, reflection roughness, room illumination | Optional scene, [S16] | Screen off/on in light and dark surroundings |
| E30 Frame illumination | Screen light falls on surrounding material | Local screen-radiance integration, frame albedo/geometry | Optional physical-scene proposal | Bright patch moved between corners |
| E31 Degauss / warm-up | Transient state changes landing, brightness or geometry | Event duration and calibrated transient fields | Events, [S07]; no generic dramatic animation assumed | Time series after documented event |
| E32 Vector / point excitation | Dwell, path speed, blanked moves and revisit timing set energy | Timestamped points/segments, dwell, current, beam profile | Separate source branch, [S11,S21] | Equal-length paths at varied speed and point dwell |
| E33 Storage writing / erase | Stored electrical pattern supports continuing display | Storage state, write-through, erase command and transient | Separate excitation branch, [S12,S20] | Write, wait, add, erase sequence |
| E34 Camera / viewer artifacts | Shutter, flare, exposure, adaptation and host sampling alter appearance | Explicit observation preset, shutter/exposure, optional glare | Observation, [S16] | Compare direct viewing and controlled captures |

## Proposed quality levels

| Dimension | Practical mode | Reconstruction mode | Measurement-oriented mode |
|---|---|---|---|
| Signal | Clean RGB or inexpensive luma/chroma filtering | Model a chosen analog signal chain | Fit measured encoder/decoder transfer and timing |
| Spatial | Analytical row profile, filtered or disabled mask | Intensity/position-dependent beam and continuous tube mapping | Fit spatial response at several positions and drive levels |
| Temporal | Stable frame-integrated appearance | Field-aware decay with persistent state | Timestamped excitation and integration over output intervals |
| Surface | Flat full-frame | Curvature and simple reflection | Measured surface and view-dependent optical response |
| Scene | None | Bezel and local illumination approximation | Calibrated environment and material response |

These are independent axes. “Reading” can use a strong spatial model with no flicker, frame, or curvature. “Arcade” can preserve field timing while simplifying the cabinet. “Museum” can prioritize physical presentation and named-device behavior. None is a measured performance tier yet.

## Dependencies worth preserving

1. Mask pitch belongs to the virtual tube, while sample footprint belongs to the output. A change in window size should not accidentally change the virtual tube's construction.
2. Distortion and convergence operate on excitation coordinates. Scene perspective acts on the resulting physical surface. Their parameter spaces must remain clear even if passes are fused.
3. Phosphor history belongs before final output encoding. Input timestamps and output frame timing need separate ownership.
4. Scene lighting should consume emitted radiance, not already tone-mapped display RGB.
5. Text rendering is a source concern. Authentic glyph patterns can matter more than increasing glow. A browser reader may intentionally use modern typography, declared as an application choice.
6. An effect bypass should remove its cost where practical. Avoid keeping expensive passes merely because their intensity is zero.
7. Presets should record an evidence status for every physical parameter: `documented`, `measured`, `fitted`, or `artistic`. Unknown physical values remain null until a named experiment supplies them.

## Suggested first implementation slice

As a hypothesis for step 2/3, prototype E10, E13, E14, E17, E18 and a restrained E25 on a flat monochrome raster. Add E19 only with a correct time convention. Use E21 and E23 next to challenge the pipeline with color. Composite decoding and vector/storage paths deserve separate experiments. This prioritization follows the reader use case and is not a platform decision.
