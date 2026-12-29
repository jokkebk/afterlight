# Presentation text and reading notes

Research v1 · 6 September 2026. This companion preserves the slide text and explanatory notes as searchable text. The [PDF](../../deliverables/crt-research-v1.pdf) preserves the reviewed slide appearance; the [PowerPoint](../../deliverables/crt-research-v1-reviewed.pptx) has editable text and full source information in its speaker notes.

## 1. CRT display simulation

Reading notes: Product research for Joonas. Scope: primarily 1960s–1990s displays. The catalogue and this briefing establish technical understanding. No renderer, calibrated preset or platform choice is claimed.

## 2. The product idea

**A reusable display layer**

Retro games, emulator hosts, and a browser Markdown reader should share the same display simulation.

The target is the visible behavior of a chosen device and signal.

**Control over the experience**

Use a flat, full-window surface for reading. Add curvature, glass, a chassis, or screen light on the frame when the application benefits.

Realism and usability can vary independently.

Reading notes: Source: user's product brief, recorded in docs/PRODUCT-IDEA.md. The initial Markdown reader is a candidate proof of concept, not yet implemented.

## 3. Several display families

**Monochrome raster**

Text terminals and compact Macs. Glyphs, beam shape and emission color define much of their identity.

**Color raster**

TVs and computer monitors. Signal decoding and the physical color-selection structure both matter.

**Point and vector**

The source chooses points or paths. Dwell and revisit timing replace a fixed raster schedule.

**Storage**

The display retains a written pattern. Writing and erasing require their own state model.

Sources: [S06: Digital Equipment Corporation, VT100 Technical Manual, Chapter 1](https://vt100.net/docs/vt100-tm/chapter1.html), [S09: Apple, Macintosh SE/30 Technical Specifications](https://support.apple.com/en-om/112247), [S11: Computer History Museum, PDP-1 Restoration Project: Spacewar!](https://www.computerhistory.org/pdp-1/spacewar/), [S20: Tektronix, 4014 and 4014-1 User's Manual, preserved transcription](https://manualzz.com/doc/19743966/tektronix-4014--4014-1-computer-display-terminal-user-s-m...), [S21: Atari, Wells-Gardner Quadrascan Color X-Y Display Service Manual, TM-183](https://www.manualslib.com/manual/4099003/Atari-Wells-Gardner-Quadrascan.html).

## 4. The electron beam

**Excitation becomes light**

A cathode supplies electrons. Focusing shapes the beam. Deflection places it on the phosphor-coated face.

The useful simulation variables are position, current, spot profile and time.

Reading notes: Image: M. A. Klompenhouwer (2006), Flat panel display signal processing, Fig.2.1, printed p.18, PDF p.33. Source figure excerpt via PDF-region rendering, no redrawing. Schematic of a representative raster CRT, not every CRT design. The electron beam is not a visible colored light beam inside the tube.

Sources: [S03: Sol Sherr, Electron Optics and Deflection, in Jerry C. Whitaker (ed.)](https://www.crt-mon.com/pdf/_CRT-Data/CRT-Electron-Optics-Chapter-5-1.pdf), [S04: M. A. Klompenhouwer, Flat panel display signal processing (2006)](https://pure.tue.nl/ws/files/1861238/200612229.pdf).

Image: Klompenhouwer, Fig. 2.1. See the [image catalogue](03-models-and-references.md) or [figure attribution](../../references/figures/README.md).

## 5. Raster timing and resolution

**525-line color System M**

About 59.94 fields per second
About 29.97 frames per second
About 15.734 kHz line rate

525 includes blanking, not just the visible picture.

**Common 625/50 systems**

50 fields per second
25 frames per second
15.625 kHz line rate

Interlace alternates line positions. Low-resolution console modes need source-specific timing.

Reading notes: ITU-R BT.470-6, Annex 1 timing tables. These are selected conventional broadcast cases, not universal CRT rates. PAL does not universally mean 625/50. 240p/288p are source-dependent non-interlaced raster conventions and must not be inferred just from texture dimensions.

Sources: [S02: ITU-R BT.470-6, Conventional television systems (1998)](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.470-6-199811-S!!PDF-E.pdf).

## 6. Beam width and detail

**Traces can overlap**

A narrow spot reveals gaps between raster rows. A wider spot blends rows and loses fine detail.

Brightness and position can change the spot. Source rows, phosphor pitch and output pixels are different coordinates.

Reading notes: Image: Klompenhouwer, Fig.2.3, printed p.20, PDF p.35. Figure excerpt via PDF-region rendering. Proposed implementation: normalized beam reconstruction, with a cheaper explicit scanline approximation if needed. Kernel width changes should not silently invent energy.

Sources: [S04: M. A. Klompenhouwer, Flat panel display signal processing (2006)](https://pure.tue.nl/ws/files/1861238/200612229.pdf).

Image: Klompenhouwer, Fig. 2.3. See the [image catalogue](03-models-and-references.md) or [figure attribution](../../references/figures/README.md).

## 7. Four mechanisms behind “bloom”

**Beam broadening**

Bright strokes become wider as the beam profile changes with drive.

**Electrical load**

Picture size or position can respond to brightness through regulation and deflection.

**Screen light spread**

Light or secondary excitation raises darkness near a bright feature.

**Observation glare**

The eye or camera adds its own halo. This belongs in the viewing model.

Reading notes: The catalogue proposes separate controls for local beam broadening, load response, screen light spread and observation glare. Halation terminology is inconsistent across shaders. CRT-Royale's author explicitly describes brightness-compensation bloom that exceeds a strictly physical match. No universal load-response curve is established.

Sources: [S03: Sol Sherr, Electron Optics and Deflection, in Jerry C. Whitaker (ed.)](https://www.crt-mon.com/pdf/_CRT-Data/CRT-Electron-Optics-Chapter-5-1.pdf), [S04: M. A. Klompenhouwer, Flat panel display signal processing (2006)](https://pure.tue.nl/ws/files/1861238/200612229.pdf), [S15: TroggleMonkey / Libretro, CRT-Royale documentation](https://docs.libretro.com/shader/crt_royale/), [S16: NIST, Impediments to Reproducibility in Display Metrology, NISTIR 6591 (2001)](https://www.nist.gov/publications/impediments-reproducibility-display-metrology).

## 8. Phosphor response has a history

**Color and decay vary**

RCA documents white P4 and green-family screens, plus cascade phosphors with different prompt and persistent colors.

A monitor name or one phosphor label does not supply a measured decay curve.

**A proposed temporal model**

Sum excitation events through a causal response curve. Fit one or more decay components per color.

Record whether “decay time” means a time constant, 10% level, or 1% level.

Reading notes: RCA HB-3 Screen Features sheet. Proposed mathematical model, not measured parameters: L(t)=sum E_k h(t-t_k), with h(t)=sum a_j exp(-t/tau_j). For one exponential, t10%=tau ln10 and t1%=tau ln100. Define energy normalization and integrate over output exposure intervals.

Sources: [S01: RCA, HB-3: Cathode-Ray Tube, Storage Tube and Monoscope section (1963 compilation)](https://bitsavers.computerhistory.org/components/rca/hb-3/1963_HB-3_CRT_Storage_Tube_and_Monoscope_Section.pdf).

## 9. Motion depends on the output display

**What the CRT contributes**

The beam excites different positions at different times. Phosphor emission then decays.

Field order and source cadence affect moving edges and flicker.

**What the modern screen limits**

A frame-held image cannot reproduce an arbitrarily short pulse. More precise decay math alone does not guarantee CRT-like motion.

Test on the actual Mac and output panel.

Reading notes: A spatial screenshot match does not validate temporal behavior. Proposed requirements: independent source/output timestamps, stable energy across host refresh rates, reset semantics for temporal history, measured output behavior. Black-frame or high-refresh strategies are later experiments, not guaranteed solutions.

Sources: [S02: ITU-R BT.470-6, Conventional television systems (1998)](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.470-6-199811-S!!PDF-E.pdf), [S04: M. A. Klompenhouwer, Flat panel display signal processing (2006)](https://pure.tue.nl/ws/files/1861238/200612229.pdf), [S16: NIST, Impediments to Reproducibility in Display Metrology, NISTIR 6591 (2001)](https://www.nist.gov/publications/impediments-reproducibility-display-metrology).

## 10. Color selection

**The tube has its own structure**

A mask or grille admits beam paths that reach the intended phosphors. Dot, slot and grille layouts create different textures.

A monochrome tube needs no RGB mask. Trinitron support-wire shadows are separate from raster gaps.

Reading notes: Image: Klompenhouwer, Fig.2.5b, printed p.22, PDF p.37, excerpted to mask diagram. Proposed controls: physical pitch, aperture coverage, phase and output footprint filtering. When too fine to resolve, integrate or attenuate the mask rather than create output moiré.

Sources: [S04: M. A. Klompenhouwer, Flat panel display signal processing (2006)](https://pure.tue.nl/ws/files/1861238/200612229.pdf), [S07: Sony, GDM-F500 Operating Instructions (1998 copyright)](https://www.sony.com/electronics/support/res/manuals/W001/W0014963M.pdf), [S19: Sony, Product & Technology Milestones: Television](https://www.sony.com/en/SonyInfo/CorporateInfo/History/sonyhistory-c.html).

Image: Klompenhouwer, Fig. 2.5b. See the [image catalogue](03-models-and-references.md) or [figure attribution](../../references/figures/README.md).

## 11. Signal artifacts belong to the signal path

**Composite video**

Separating luma and chroma can create false color, dot crawl and lost detail. The decoder and signal phase matter.

RF adds reception behavior on top.

**RGB and separated Y/C**

RGB avoids composite color encoding. Y/C separates luma and chroma.

The same monitor may look different with another connection. Its tube preset should remain reusable.

Reading notes: The 1084 manual distinguishes composite, separated luma/chroma, digital RGBI and analog RGB. Sony's PVM manual attributes reduced cross-color and cross-luminance to its comb filter. Proposed architecture: signal profile separate from tube profile. SECAM and PAL should not merely reuse an NTSC phase knob.

Sources: [S08: Sony, PVM-M4/M2 Operating Instructions, 3-859-663-25(1) (1996)](https://device.report/m/1f868134a73b94630846e1d58f7302c05da551b270e84e0fa093861718427c82), [S10: Commodore, 1084 Color Monitor User's Guide, 120V edition](https://gona.mactar.hu/Commodore/monitor/manuals/1084_120V_manual.pdf), [S13: Analog Devices, Video Basics / Basics of Analog Video](https://www.analog.com/en/resources/technical-articles/basics-of-analog-video.html).

## 12. Tone response and linear light

**The input needs a meaning**

Video-drive values and color-managed application pixels are different starting points.

Declare transfer, black level, primaries and white point. Keep cutoff and drive separate.

**Light processing needs consistency**

Accumulate emission and blur light in linear space. Encode for the output once.

sRGB has a piecewise transfer. A gamma control should not double as a glow control.

Reading notes: Poynton places the dominant CRT nonlinearity in the electron gun. Linear-light pass order is the proposed simulation convention. BT.1886 is a modern studio reference, not a measured curve for a historical model. A neutral bypass must have a tested color path.

Sources: [S05: Charles Poynton, Gamma FAQ (1997), preserved copy](https://johnloomis.org/ece563/notes/color/Poynton/GammaFAQ.html), [S17: W3C, A Standard Default Color Space for the Internet: sRGB](https://www.w3.org/Graphics/Color/sRGB.html), [S18: ITU-R BT.1886, Reference electro-optical transfer function (2011)](https://www.itu.int/rec/R-REC-BT.1886/en).

## 13. Geometry and surroundings are independent

**Deflection geometry**

Pincushion, skew and linearity describe where the beam lands.

**Surface and viewpoint**

Tube shape and viewing angle determine the projected surface.

**Glass and ambient light**

Reflection, tint and transmission change apparent contrast.

**Chassis and illumination**

The screen can light the nearby frame. Full-window mode should omit the frame cleanly.

Reading notes: The separation into independent controls is a design proposal. A curved surface can have corrected raster geometry. Frame lighting should respond to local screen radiance rather than a single global image average.

Sources: [S03: Sol Sherr, Electron Optics and Deflection, in Jerry C. Whitaker (ed.)](https://www.crt-mon.com/pdf/_CRT-Data/CRT-Electron-Optics-Chapter-5-1.pdf), [S07: Sony, GDM-F500 Operating Instructions (1998 copyright)](https://www.sony.com/electronics/support/res/manuals/W001/W0014963M.pdf), [S16: NIST, Impediments to Reproducibility in Display Metrology, NISTIR 6591 (2001)](https://www.nist.gov/publications/impediments-reproducibility-display-metrology).

## 14. Healthy operation, faults and events

**Normal identity**

Beam profile, phosphor response, signal bandwidth and color structure.

**Adjustments**

Small convergence and geometry errors, focus and white balance.

**Faults and aging**

Noise, lost sync, severe landing errors and phosphor wear need explicit presets.

**Transient events**

Degaussing and warm-up should follow a documented event, with controllable intensity.

Reading notes: These categories prevent every CRT preset from looking damaged. Photographic rolling bands and lens flare should remain in an explicit observation layer. Detailed fault magnitudes and aged-specimen behavior are not calibrated in this research.

Sources: [S07: Sony, GDM-F500 Operating Instructions (1998 copyright)](https://www.sony.com/electronics/support/res/manuals/W001/W0014963M.pdf), [S08: Sony, PVM-M4/M2 Operating Instructions, 3-859-663-25(1) (1996)](https://device.report/m/1f868134a73b94630846e1d58f7302c05da551b270e84e0fa093861718427c82).

## 15. DEC VT100

**A text-first benchmark**

The manual specifies a 12-inch tube, P4 phosphor and a 7×9 character matrix.

Priorities: glyph reconstruction, white emission, beam shape and readable intensity. Photographic tint is not a phosphor measurement.

Reading notes: 1978 family. Active display size specified as 203×127 mm. Photo shows a running directory listing. Base versus advanced-video text capacity differs; this deck does not prescribe a universal 132-column line count.

Sources: [S06: Digital Equipment Corporation, VT100 Technical Manual, Chapter 1](https://vt100.net/docs/vt100-tm/chapter1.html), [S24: DEC, VT100 original manual scans, Bitsavers catalogue](https://bitsavers.org/pdf/dec/terminal/vt100/).

Image: Jason Scott · CC BY 2.0. See the [image catalogue](03-models-and-references.md) or [figure attribution](../../references/figures/README.md).

## 16. IBM 5151

**Green monochrome PC text**

A useful contrast with the VT100: different source glyphs, display proportions and monochrome character.

Fit the green emission and temporal response to a specimen. The often-cited P39 designation is not verified in this first research release.

Reading notes: Photo shows IBM PC 5150 with 5151, running MS-DOS 5.0. IBM manual distinguishes brightness and contrast controls. No exact refresh, decay or spot-size constants are asserted.

Sources: [S23: IBM, RT PC Guide to Operations, second edition (September 1986)](https://www.bitsavers.org/pdf/ibm/pc/rt/75X0178_IBM_RT_PC_Guide_to_Operations_2ed_Sep86.pdf).

Image: Boffy b · CC BY-SA 3.0. See the [image catalogue](03-models-and-references.md) or [figure attribution](../../references/figures/README.md).

## 17. Macintosh SE/30

**Dense monochrome graphics**

Apple's explicit screen-size note gives 512×342 pixels with a 1-bit built-in display.

This tests compact GUI text, fine lines and restrained light spread. The optional chassis adds a strong identity without defining the core renderer.

Reading notes: Introduced 19 January 1989. Apple's generic table contains an inconsistent 512×384 row; use its explicit 512×342 screen-size note and cross-check service documentation before implementation. Photo is a running System 7.5.5 Finder; no open photo license established.

Sources: [S09: Apple, Macintosh SE/30 Technical Specifications](https://support.apple.com/en-om/112247).

Image: ShareBrained · research reference. See the [image catalogue](03-models-and-references.md) or [figure attribution](../../references/figures/README.md).

## 18. Commodore 1084

**One family, several signal paths**

The 120V manual distinguishes composite, separated luma/chroma, RGBI and analog RGB.

This makes a useful test of signal and tube independence. Identify the regional and hardware revision before fitting a preset.

Reading notes: Photo is an unlit first European PAL variant. The cited manual is a North American NTSC edition. They provide complementary family references, not one calibrated specimen. Slot pitch and exact tube variation remain open.

Sources: [S10: Commodore, 1084 Color Monitor User's Guide, 120V edition](https://gona.mactar.hu/Commodore/monitor/manuals/1084_120V_manual.pdf).

Image: Gestumblindi · CC BY-SA 4.0. See the [image catalogue](03-models-and-references.md) or [figure attribution](../../references/figures/README.md).

## 19. Sony PVM M2 / M4

**A professional video benchmark**

The 1996 manual specifies 600 TVL for M2 and 800 TVL for M4. These describe horizontal detail, not raster height.

Compare clean RGB with composite decoding. Fit convergence and beam response to the chosen model.

Reading notes: Running color game photograph, seller-identified PVM-20M2E. Exact specimen identity, input connection and processing history are unverified. This is an appearance reference, not calibration evidence. Manufacturer limits are not recommended distortion defaults.

Sources: [S08: Sony, PVM-M4/M2 Operating Instructions, 3-859-663-25(1) (1996)](https://device.report/m/1f868134a73b94630846e1d58f7302c05da551b270e84e0fa093861718427c82), [S22: Imatest, How to compute resolution in TV Lines (TVL)](https://imatest.atlassian.net/wiki/spaces/KB/pages/11416109370).

Image: RetroGamer.ae · seller-identified PVM-20M2E. See the [image catalogue](03-models-and-references.md) or [figure attribution](../../references/figures/README.md).

## 20. Early targets broaden the historical range

**DEC Type 30 / PDP-1**

Early 1960s point plotting and Spacewar! require timed point events.

**Sony TV8-301**

The 1960 monochrome television adds a small consumer-TV target.

**Sony KV-1310**

The 1968 Trinitron introduces an early aperture-grille color-TV target.

**Evidence still needed**

Exact tube response, signal region and working-screen measurements for each model.

Reading notes: Model images and operating PDP-1 references are linked in the reference catalogue. No claim that these three displays share the same timing or phosphor model. The DigiBarn image download failed certificate validation and remains a linked reference.

Sources: [S11: Computer History Museum, PDP-1 Restoration Project: Spacewar!](https://www.computerhistory.org/pdp-1/spacewar/), [S19: Sony, Product & Technology Milestones: Television](https://www.sony.com/en/SonyInfo/CorporateInfo/History/sonyhistory-c.html).

## 21. Tektronix 4014

**Storage changes the abstraction**

The terminal can retain a written image. Its manual also describes erase and write-through behavior.

A stored-image state and beam events fit this model. A very long afterglow setting alone would miss the mechanism.

Reading notes: Running plotted curves photographed by the owner. The storage patent supports the electrical storage/flood-gun distinction. Storage retention is not infinite phosphor persistence. Exact erase transient and specimen response need measurements.

Sources: [S12: Tektronix, US3600509A, controlled image persistence in a storage tube (1971)](https://www.freepatentsonline.com/3600509.html), [S20: Tektronix, 4014 and 4014-1 User's Manual, preserved transcription](https://manualzz.com/doc/19743966/tektronix-4014--4014-1-computer-display-terminal-user-s-m...).

Image: Jim Rees · running storage display. See the [image catalogue](03-models-and-references.md) or [figure attribution](../../references/figures/README.md).

## 22. Two further tests of the framework

**Wells-Gardner K6100**

Color X-Y arcade display.

Needs path speed, dwell, blanked movement and beam registration. A framebuffer-only approximation loses source events.

**Sony GDM-F500**

Late-1990s flat Trinitron computer monitor.

Tests dense raster reconstruction, fine grille detail and subtle errors. A CRT can have a flat face and a sharp desktop image.

Reading notes: Atari TM-183 is the primary service-manual lead for the color X-Y family. F500 official support identifies a 21-inch flat Trinitron and its manual carries a 1998 copyright. No unverified maximum-resolution or refresh-rate claim is made.

Sources: [S07: Sony, GDM-F500 Operating Instructions (1998 copyright)](https://www.sony.com/electronics/support/res/manuals/W001/W0014963M.pdf), [S21: Atari, Wells-Gardner Quadrascan Color X-Y Display Service Manual, TM-183](https://www.manualslib.com/manual/4099003/Atari-Wells-Gardner-Quadrascan.html).

## 23. Candidate abstraction boundaries

**Source**

Raster frames and fields, or timestamped beam/storage events. Preserve aspect and color meaning.

**Signal and drive**

Connection, decoding, bandwidth, transfer and load response.

**Tube and emission**

Beam footprint, landing, phosphor structure and history.

**Surface and presentation**

Glass, scene, output sampling and practical full-window overrides.

Reading notes: Original architectural synthesis from the research. These are conceptual contracts rather than a fixed GPU-pass order. Some effects require coupling or persistent state. Convenient defaults should coexist with more precise input contracts.

## 24. Realism can vary by dimension

**Spatial**

Analytical beam approximation or fitted profiles and high-quality mask integration.

**Temporal**

Stable frame-integrated reading or field-aware, timestamped excitation.

**Signal**

Clean RGB or a particular analog encoder and decoder.

**Physical presentation**

Flat full-frame content or a curved tube with glass, frame and surrounding light.

Reading notes: Proposed quality axes. They are independent, not four settings on one global realism slider. Performance is unmeasured. A physically elaborate enclosure need not force signal noise or flicker.

## 25. Validation uses controlled patterns

**Spatial and signal tests**

Gray ramps, bright dots, line sweeps, crosshatches and saturated edges.

Change remote screen load to separate picture-size response from local beam broadening.

**Temporal and scene tests**

Brief pulses, moving bars, alternating fields, scrolling text and moving corner highlights.

Record reference settings and test the same fixtures on the actual output panel.

Reading notes: Full fixture catalogue in docs/research/04-validation-and-next-steps.md. Proposed measurements include FWHM, luminance transfer, centroid registration and temporal decay. Numeric tolerances await reference uncertainty estimates.

Sources: [S16: NIST, Impediments to Reproducibility in Display Metrology, NISTIR 6591 (2001)](https://www.nist.gov/publications/impediments-reproducibility-display-metrology).

## 26. What the reference collection establishes

**Useful evidence**

Manufacturer manuals establish construction and intended behavior. Seven collected photos show chassis and screen appearance, including five working displays.

Every photo has a source and attribution record.

**Limits to preserve**

No photo is calibrated. Camera exposure and white balance can mislead. We still need controlled color-monitor patterns and macro/decay captures.

Named presets remain future targets.

Reading notes: Reference manifest: references/images.json. Source registry: references/sources.json. Some photos have open licenses, others are included as research references with reuse not established. No photo has been AI-generated or enhanced.

Sources: [S16: NIST, Impediments to Reproducibility in Display Metrology, NISTIR 6591 (2001)](https://www.nist.gov/publications/impediments-reproducibility-display-metrology).

## 27. The next decision is a measured prototype

**A small first slice**

Start with flat monochrome text, beam shape, tone and restrained light spread. Add correctly timed history and a color-mask challenge.

Keep search, selection and accessibility in the reader's acceptance criteria.

**Mac, web, or both**

Compare candidate GPU implementations on the same fixtures. Measure color handling, timing, high-DPI output and integration cost.

The research does not yet select a platform.

Reading notes: Proposed next stage. Verify current Metal/WebGL/WebGPU documentation and browser support when conducting the platform comparison. No benchmark, API compatibility or performance claim is made in this research release.

## 28. Research handoff

**The catalogue**

Product idea
Technical groundwork
34-effect catalogue
11 historical model targets
Visual reference gallery
24 annotated sources

**The path to faithful presets**

Family-inspired
Documented
Fitted to an identified specimen
Validated against independent patterns

Unknown physical values stay unknown until measured.

Reading notes: Read README.md for navigation. All equations, proposed controls, evidence limits and continuation questions are in docs/research/. The first research release is complete, while device calibration, implementation and the platform decision remain future stages.
