# Technical groundwork

Research v1, 6 September 2026. Source IDs resolve in [the annotated bibliography](05-sources.md). **Established** means the mechanism is supported. It does not mean we measured its magnitude on a particular surviving monitor. **Proposal** marks a simulation or product choice.

## 1. A useful definition of the target

The target should be the light a viewer would see from a specified display, supplied with a specified signal, in a specified environment. An arbitrary photograph adds another system: camera exposure, lens flare, white balance, shutter timing, and image processing. The research therefore distinguishes:

`content → source electronics / signal → display electronics → beam deposition → phosphor emission → glass / scene → viewer`

This causal chain is a research model, not a committed sequence of GPU passes. Some stages require coupled calculations or history. Framebuffer-only input can approximate an earlier signal chain, but cannot recover timing or waveform information already discarded by the source.

## 2. What the tube does

A heated cathode supplies electrons. Electrodes control beam current and focus, acceleration gives electrons energy, and deflection positions the beam on a phosphor-coated face. Beam position, current, and spot profile determine where excitation occurs. The tube carries electrons internally, rather than a visible shaft of colored light. Common TV and monitor designs use magnetic deflection. Electrostatic deflection is important in instrumentation. Focusing and deflection are separate functions. [S03]

A raster display sweeps across rows while varying beam current. During retrace, blanking normally suppresses visible emission. A point-plot display addresses positions directly. A vector display draws along paths. A storage display adds a mechanism that retains a written pattern. These differences belong in the source and excitation model. They cannot all be reproduced faithfully by placing dark horizontal stripes over a finished image. [S02, S11, S12]

## 3. Raster structure and resolution

### Timing has several independent quantities

| Quantity | Meaning | Consequence for the library |
|---|---|---|
| Total lines | Includes active picture and vertical blanking | Never equate 525 or 625 with visible image height |
| Active lines | Rows carrying the selected picture area | Determines raster spacing in the visible surface |
| Field rate | Rate of successive interlaced fields | Matters for flicker and motion sampling |
| Frame rate | Rate of complete two-field cycles for 2:1 interlace | Half the field rate in these systems |
| Horizontal rate | Number of line periods per second | Couples line count and refresh |
| Active line duration | Time available for horizontal picture information | Converts bandwidth into spatial detail |
| Source sample grid | Digital representation of a signal or application image | Distinct from phosphor pitch and output pixels |

For the standard color System M case, 525 total lines, about 59.94 fields/s, about 29.97 frames/s, and about 15.734 kHz horizontal rate belong together. Common 625/50 systems use 50 fields/s, 25 frames/s, and 15.625 kHz. These are selected broadcast cases, not universal CRT settings. PAL, NTSC, and SECAM name color systems and should not serve as universal aliases for resolution or refresh. [S02]

Console modes commonly called 240p and 288p repeatedly address one set of line positions instead of alternating interlaced fields. Exact line count and cadence depend on the source hardware. **Proposal:** carry `scanMode`, field parity, timestamps, active area, and pixel aspect explicitly. Do not infer them solely from an input texture's dimensions.

### A scanline is a luminous trace

The beam has finite width. Adjacent traces may leave visible gaps or overlap. A Gaussian is a useful first spatial approximation. Beam width can increase with drive and away from the screen center. The relationship between spot size and line spacing explains why a low-resolution image may show gaps while a dense desktop appears relatively continuous. [S04]

**Proposal:** reconstruct energy from adjacent source rows using a normalized beam kernel. A final dark-line overlay can remain a cheap quality mode, with its limitations named. Preserve average energy when changing kernel width, unless an explicit drive or efficiency model changes it.

Horizontal detail also depends on the signal path's bandwidth. The source's digital pixel grid is not a fixed addressing grid in a monochrome tube. A color tube has a physical phosphor pattern, but that pattern is another sampling structure. **Proposal:** use three coordinate systems: source samples, continuous tube surface, and destination display pixels. [S04]

TV lines measure horizontal resolving ability using alternating vertical lines over a width equal to picture height. They are not the raster's vertical line count. A PVM described as 800 TVL does not have an 800-row raster. The manufacturer separately specifies signal and resolving performance. [S08, S22]

## 4. Color selection and screen structure

A color tube directs its beams through a mask or grille so that each excites the intended phosphor. Dot, slot, and vertical stripe arrangements create different fine textures. A monochrome screen needs no RGB selection pattern. Trinitron uses an aperture grille, with stabilization wires that can cast faint horizontal shadows. These are separate from raster spacing. [S04, S07, S19]

**Proposal:** specify phosphor layout in tube units, including pitch, aperture coverage, and phase. Resolve it against the output pixel footprint. At insufficient output resolution, reduce or integrate the pattern instead of allowing false moiré. Pattern geometry alone is insufficient for exact color purity: a higher fidelity model needs per-gun landing and phosphor response.

Convergence and purity describe different failures. Convergence error separates the color components of a nominally shared feature. Purity error excites an unintended phosphor and can tint a broad area. **Proposal:** model convergence as smooth channel displacement fields and purity as spatially varying cross-channel excitation. A generic global RGB split is only an approximation. Adjustment controls in Sony's monitor documentation distinguish these concerns. [S07]

## 5. Bright areas: four different mechanisms

| Mechanism | Observable result | Proposed representation |
|---|---|---|
| Local beam broadening | A bright stroke becomes wider | Spot width as a function of local excitation |
| Electrical load and regulation | Picture size or position responds to brightness distribution | Filtered load state coupled to geometry and drive |
| Light spread inside the display | A bright feature raises nearby darkness | Measured point/edge spread with narrow and broad components |
| Viewer or camera glare | A halo in perception or a recording | Optional observation layer, separate from the tube |

Beam-current dependence is established. Changes in accelerating voltage also affect deflection. The sign and magnitude of a real set's load response depend on its circuits. A generic scalar based on average picture level is therefore a **proposal**, not a measured high-voltage simulation. [S03, S04]

The word *halation* is inconsistent in shader documentation: it can describe optical diffusion or electron-related secondary excitation. **Proposal:** use causal names such as `screenLightSpread` and reserve a specific backscatter model for evidence that distinguishes it. CRT-Royale's author explicitly explains that part of its bloom compensates for brightness lost to the mask, beyond a strictly realistic appearance. It is valuable implementation precedent, with declared compromises. [S15]

## 6. Phosphor emission and time

Phosphor formulations differ in emitted color and decay. RCA's handbook distinguishes white P4, yellowish-green P1, and a P7 cascade screen with different prompt and persistent colors. Those examples demonstrate why one exponential and one RGB tint cannot cover the whole period. Descriptions such as “long persistence” depend on excitation and the threshold at which decay is observed. [S01]

A short television phosphor response is not evidence that every terminal or radar tube had the same response. Nor does the label “P22” establish one universal RGB decay curve. **Proposal:** store per-channel or per-component response curves and their measurement conditions. Avoid assigning physical milliseconds to a named monitor without evidence.

### Proposed temporal model

For excitation energy `E_k(x,y)` at event time `t_k`, use:

`L(x,y,t) = Σ_k E_k(x,y) h(t − t_k)`

with a nonnegative, causal response `h`. A useful fitted family is a weighted sum of exponentials:

`h(t) = Σ_j a_j exp(−t/τ_j), for t ≥ 0`

Declare whether amplitudes normalize peak or integrated energy. This is a model choice. For a single exponential, `t_10% = τ ln(10)` and `t_1% = τ ln(100)`. Comparing a vendor's “1% decay time” directly with another source's time constant would be wrong.

For each component, history can advance with `H ← H exp(−Δt/τ) + E`. Here `E` must represent newly deposited excitation, not an unchanged framebuffer repeatedly added without a time convention. Integrating emission over each output exposure interval avoids missing a short pulse between samples. Reset and resize semantics must be explicit.

### Motion and the host display

A CRT deposits light at different times across its surface. The modern screen has its own update timing and persistence. Consequently, a screenshot can match spatial appearance while motion still differs. A sample-and-hold screen cannot reproduce an arbitrarily brief CRT pulse merely by calculating a precise decay curve. Higher refresh, carefully controlled presentation, or brightness tradeoffs may help, but require measurement on the target hardware. [S04, S16]

### Storage is a separate branch

Tektronix's storage-tube patent describes a stored electrical image and flood-gun operation. **Proposal:** represent stored charge/image state, write-through behavior where applicable, and erase events separately from phosphor afterglow. Ordinary scrolling and deletion need an explicit practical mode if the chosen historical terminal could not perform them that way. [S12]

## 7. Signal artifacts

Composite video combines luma and chroma information. Decoder separation can confuse them, producing false color in fine patterns and luminance patterns near color transitions. Component RGB avoids this specific encoding ambiguity. Y/C separates those channels, while RF adds transmission and reception behavior. The Sony PVM manual explicitly links its comb filter to reduced cross-color and cross-luminance artifacts. [S08, S13]

**Proposal:** let clean RGB bypass composite processing. An optional encoder/decoder model should expose chroma and luma bandwidth, phase, filtering, and temporal context. PAL and SECAM require their own encoding/decoding behavior. A scanline-timed distortion or noise process can approximate instability, but should be labeled as such.

Dithering and alternating colors may blend through limited bandwidth. Whether that is desired depends on the actual source and connection. **Proposal:** validate with paired RGB and composite references of identical source patterns. Avoid baking a console's palette or artifact-color generator into the tube preset.

## 8. Tone, black, and environment

The electron gun contributes the CRT's nonlinear drive-to-light relationship. A power law is useful, but cutoff, black offset, drive, white balance, and operating state matter. Gamma is not a glow control. Poynton's account locates the main nonlinearity in the gun rather than the phosphor. [S05]

**Proposal:** declare the input's meaning. For video-drive values, apply the selected CRT transfer. For color-managed application imagery, decode its color space and explicitly choose either appearance preservation or a virtual video encoding. Perform light addition, optical blur, and phosphor-history accumulation in linear light. Encode for the output once. sRGB itself has a piecewise transfer function, so a blanket `pow(x, 2.2)` is not exact sRGB decoding. [S17]

Modern BT.1886 is useful as a reference transfer for studio displays, but its 2011 date means it is not evidence of a particular 1970s monitor's measured response. [S18]

Dark phosphor and face glass can reflect the room even with no beam excitation. Measurement optics can introduce their own glare. **Proposal:** separate emitted black, ambient reflection, broad screen scatter, and camera flare in both simulation and calibration. A gray inactive screen is not necessarily an elevated electronic black level. [S16]

## 9. Geometry and physical presentation

Deflection distortion, surface curvature, perspective, and cropping are different transformations. A curved tube can display corrected straight lines. A flat outer face does not imply absence of all electron-optical correction. **Proposal:** place raster geometry on the tube surface, then apply optional viewing geometry and glass optics. When physical curvature is disabled, preserve the chosen beam, signal, mask, and temporal behavior. [S03, S07]

For a scene, outgoing screen light can illuminate the bezel. **Proposal:** sample spatially varying screen radiance onto a simple frame material before attempting full scene lighting. A uniform frame glow loses the relationship between bright image regions and nearby frame surfaces. Neither chassis rendering nor this lighting should consume layout space in full-window mode.

## 10. What step 1 establishes

The likely reusable abstraction is a set of source, signal, excitation, emission, surface, and presentation contracts. This is an architectural hypothesis, not a final API. It supports selective realism and exposes the information a later platform experiment must preserve. A reference shader is useful for comparisons, but cannot replace monitor evidence or output-display calibration.
