# Iconic models and visual references

This is a proposed validation set. **None of these presets is implemented or calibrated.** Models were selected for historical identity and for distinct demands on the rendering pipeline. Dates describe an introduction when supported, otherwise a manual or broad period. Source IDs resolve in [05-sources.md](05-sources.md).

## Target models and the controls they exercise

| Target | Why include it | Knobs / capabilities needed | What is known; what remains open |
|---|---|---|---|
| **DEC Type 30 / PDP-1**, early 1960s | Spacewar! and early interactive graphics | Timestamped point excitation, dwell, decay, round viewport, optional dark enclosure | CHM documents point plotting [S11]. Exact phosphor response and specimen geometry remain unmeasured. Do not turn its point stream into an invented raster |
| **Sony TV8-301**, 1960 | Early portable monochrome television | TV raster timing, mono emission, bandwidth, curved presentation, optional RF path | Identity/year from Sony [S19]. Exact signal-region profile and tube data are follow-up work |
| **Sony KV-1310**, 1968 | Early Trinitron color television | Aperture grille, consumer signal decoding, beam width, tube surface, enclosure | Sony establishes model and grille architecture [S19]. Exact regional signal chain, pitch and decay need model documentation |
| **Tektronix 4014 / 4014-1**, 1970s | Storage graphics and plotting | Stored-image state, vectors, explicit erase, optional write-through, green emission | User manual documents storage and write-through [S20]. Avoid equating storage retention with a huge phosphor time constant |
| **DEC VT100**, 1978 family | Strong text-first reference for the reader | Mono beam, authentic glyph source option, P4 white emission, active aspect, adjustable intensity | Manual specifies 12-inch P4 and 7×9 glyph matrix [S06,S24]. The active display is 203×127 mm, not automatically the full tube aspect. Measured response pending |
| **IBM 5151**, early 1980s | Familiar green monochrome PC display | Green emission, crisp text source, persistence curve, separate cutoff/drive | Running owner photo [R02] and IBM controls description [S23]. Frequently cited P39 assignment and exact decay are **not verified here** |
| **Wells-Gardner K6100 / Atari Quadrascan**, early 1980s family | Color vector arcade displays | Vector paths, speed/dwell, RGB beam registration, color screen structure, cabinet integration | Primary X-Y service manual identified [S21]. Exact tube/mask and game cabinet must be specified before claiming a calibrated Tempest-like preset |
| **Commodore 1084 family**, late 1980s | One monitor family serving several source paths | RGB/RGBI versus composite/Y-C, regional timings, color structure, beam shape | 120V manual documents the input distinction [S10]. PAL/S/P/D revisions must be separate records. Slot-mask/pitch claims for an exact tube still need primary tube evidence |
| **Macintosh SE/30**, 1989 | Compact monochrome Mac GUI | 512×342 1-bit source, mono raster, white emission, subtle spread, optional compact chassis | Apple explicitly notes 512×342 [S09], despite an inconsistent generic table row. Tube spectrum, timing and spot profile need deeper service data |
| **Sony PVM-20M4 / 20M2**, 1996 manual | Professional video and a demanding color benchmark | Aperture grille, clean RGB and composite branches, high resolving ability, convergence, selectable white balance | Manual distinguishes M4 and M2, including 800 versus 600 TVL specifications [S08]. These are horizontal resolution figures, not vertical rows |
| **Sony GDM-F500**, 1998 manual | Sharp late-era computer CRT with a flat face | Fine grille, high-density raster, weak visible gaps, precise geometry, convergence, damper shadows | Official manual/support [S07]. Useful counterexample to compulsory curvature. Mode-dependent response and exact output matching remain unmeasured |

## Suggested coverage order

**First:** VT100-inspired white text and Macintosh SE/30-inspired dense mono graphics. They connect directly to the reader and force attention to glyphs, source resolution and readability.

**Second:** a documented 1084 revision and PVM-M4/M2 pair. They test signal/tube separation and show why “professional CRT” and “consumer/computer monitor” should not share one exaggerated scanline preset.

**Third:** GDM-F500, to challenge high-resolution scaling and the assumption that a CRT must look curved or distressed.

**Separate research branches:** Type 30, K6100 and 4014. Their event or storage semantics deserve dedicated adapters. TV8-301 and KV-1310 expand historical coverage once their exact signal and tube variants are documented.

## Collected photographs

The source links below identify the reference photographs used by the study.

### R01 · DEC VT100

**Running: directory listing.** 2013 Living Computer Museum photograph. Useful for enclosure, text density and reflected light. Photographic tint does not override the documented P4 phosphor. Reproduced unchanged, scaled to fit.

Source: [Jason Scott](https://commons.wikimedia.org/wiki/File:DEC_VT100_terminal.jpg). [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).

### R02 · IBM 5151 with IBM PC 5150

**Running: MS-DOS 5.0.** Owner photograph. Useful green monochrome text and complete desktop proportions. No calibrated emission or decay data. Reproduced unchanged, scaled to fit.

Source: [Boffy b](https://commons.wikimedia.org/wiki/File:IBM_PC_5150.jpg). [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

### R03 · Tektronix 4014

**Running: plotted curves.** Owner's running terminal photograph. Shows green storage display, fine curves and illuminated screen background. Copy included for this research, not cleared as a library asset. Image unchanged.

Source: [Jim Rees (source page)](https://jim.rees.org/computers/t4014.html). No open license established; research reference.

### R04 · Commodore 1084, first European PAL version

**Unlit: chassis and glass.** 2021 photograph. This PAL variant is not the 120V NTSC manual specimen. Useful for surface/chassis, not operating behavior. Reproduced unchanged, scaled to fit.

Source: [Gestumblindi](https://commons.wikimedia.org/wiki/File:Commodore1084_first_version_front.jpg). [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

### R05 · Apple Macintosh SE/30

**Running: System 7.5.5 Finder.** Owner's booted-machine photo. Useful for compact mono desktop geometry and dense UI. Copy included for research, not cleared as a library asset. Image unchanged.

Source: [ShareBrained Strategic Retro-Technology Reserve](https://sharebrained.com/vintage/computer/apple/mac-se30/). No open license established; research reference.

### R06 · Sony PVM-20M2U (seller identification)

**Unlit: chassis and glass.** Provisional seller identification, no rear label verified. M2 family appearance reference only, not a photo of an M4 specimen and not evidence of operating image quality. Image unchanged.

Source: [eBay listing 257363983811; photographer not established](https://www.ebay.com/itm/257363983811). No open license established; research reference.

### R07 · Sony PVM-20M2E (seller identification)

**Running: color game scene.** Seller-supplied image from [RetroGamer.ae](https://retrogamer.ae/products/sony-pvm-20m2e-20-inch). Exact rear-label identity, input connection and processing history are unverified. Useful for visible raster, bright detail and ambient reflections, not for fitting pitch, gamma or glow. No open license established. Reproduced unchanged as a research reference.

## Additional picture and motion references

- [CHM's Spacewar! exhibit](https://www.computerhistory.org/pdp-1/spacewar/) and [DigiBarn's operating PDP-1 demonstration](https://www.digibarn.com/history/06-09-21-Spacewar/index.html): running Type 30 imagery. The DigiBarn image download failed certificate validation, so this remains a linked reference.
- [Sony's television history](https://www.sony.com/en/SonyInfo/CorporateInfo/History/sonyhistory-c.html): manufacturer pictures of the TV8-301 and KV-1310. Use to establish model appearance, not image quality.
- [VT100 running WPS-8](https://bitsavers.org/pdf/dec/terminal/vt100/vt100_wps-8.jpg): additional operating-text reference in the original-manual archive.
- [Commodore 1084 source page and videos](https://crtdatabase.com/crts/commodore/commodore-1084): leads for source-path comparisons. Community technical fields require a primary-source cross-check.
- [Sony GDM-F500 official support](https://www.sony.com/electronics/support/product/gdm-f500/manuals): model illustration and original manual. The browser could access the manual while direct download returned 403.

## Gaps in v1

We still need a clearly identified color monitor running controlled patterns, macro photographs of dot/slot/grille structures, and short-exposure or instrumented decay captures. The unlit color-monitor photos cover chassis and glass only. The running PVM image adds color appearance, but lacks controlled capture conditions. A gallery cannot establish model fidelity without those missing observations.
