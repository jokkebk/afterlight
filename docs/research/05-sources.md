# Annotated sources

Accessed 6 September 2026. The catalogue favors original manufacturer documents, standards, original research, and authors' own implementation documentation. Archives and mirrors host several original documents. Search-result crawl dates are not publication dates. Entries state retrieval depth and limitations.

The technical interpretation and proposed API/validation work are original synthesis. Photos are catalogued separately in [03-models-and-references.md](03-models-and-references.md), with attribution in `references/images.json`.

## S01 · RCA, HB-3: Cathode-Ray Tube, Storage Tube and Monoscope section (1963 compilation)

[Open source](https://bitsavers.computerhistory.org/components/rca/hb-3/1963_HB-3_CRT_Storage_Tube_and_Monoscope_Section.pdf)

Manufacturer handbook. Screen Features sheet dated 11-58: P1/P2/P4/P7/P12/P14 distinctions. Indexed text inspected; full download timed out. Use for qualitative phosphor families, not fitted decay constants.

## S02 · ITU-R BT.470-6, Conventional television systems (1998)

[Open source](https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.470-6-199811-S!!PDF-E.pdf)

Primary historical standard. Annex 1, Tables 1–2 and timing diagrams. Inspected text. System-specific total lines, rates, interlace and blanking. This historical edition is superseded, intentionally selected for the period.

## S03 · Sol Sherr, Electron Optics and Deflection, in Jerry C. Whitaker (ed.)

[Open source](https://www.crt-mon.com/pdf/_CRT-Data/CRT-Electron-Optics-Chapter-5-1.pdf)

Authored engineering reference, retrieved PDF. Sections 5.1.1–5.1.2, 5.2, 5.3.2, 5.4. Physical focusing, beam/voltage relations and deflection errors. Publication date not established in the excerpt. Examples do not specify every television.

## S04 · M. A. Klompenhouwer, Flat panel display signal processing (2006)

[Open source](https://pure.tue.nl/ws/files/1861238/200612229.pdf)

Original PhD thesis, DOI 10.6100/IR616246. Retrieved PDF. Section 2.1, printed pp. 18–22 (PDF pp. 33–37), plus temporal display analysis. Figures 2.1, 2.3 and 2.5 are useful explanatory references. Its example short decay is not a universal phosphor value.

## S05 · Charles Poynton, Gamma FAQ (1997), preserved copy

[Open source](https://johnloomis.org/ece563/notes/color/Poynton/GammaFAQ.html)

Author-written technical explanation hosted by John Loomis. Retrieved text. Questions on CRT transfer and the electron gun. The canonical Rehabilitation_of_gamma.pdf URL returned 404 during this session, so this preserved FAQ supplies the accessible reference.

## S06 · Digital Equipment Corporation, VT100 Technical Manual, Chapter 1

[Open source](https://vt100.net/docs/vt100-tm/chapter1.html)

Primary manual transcription, retrieved HTML. Display specifications: 12-inch CRT, P4 phosphor, 7×9 character matrix and active area. The page is marked DRAFT by its transcriber. Scan cross-check available in the companion Bitsavers catalogue.

## S07 · Sony, GDM-F500 Operating Instructions (1998 copyright)

[Open source](https://www.sony.com/electronics/support/res/manuals/W001/W0014963M.pdf)

Primary manual via official support. PDF image-only in web reader; title/date and adjustment sections corroborated with the manufacturer's manual transcription at https://sony.manymanuals.com/monitors/gdm-f500/user-manual-32391 . Sections on geometry, convergence, landing, degauss and damper wires. Official support identifies 21-inch flat Trinitron. Full specimen calibration pending.

## S08 · Sony, PVM-M4/M2 Operating Instructions, 3-859-663-25(1) (1996)

[Open source](https://device.report/m/1f868134a73b94630846e1d58f7302c05da551b270e84e0fa093861718427c82)

Primary manufacturer manual mirrored by device.report. Features p.4 and specifications pp.16–17: M4/M2 resolution distinctions, signal inputs, comb filter, white balance and geometry limits. Inspected extracted text. Model/suffix differences matter.

## S09 · Apple, Macintosh SE/30 Technical Specifications

[Open source](https://support.apple.com/en-om/112247)

Primary support record. Introduction 19 January 1989, built-in 1-bit CRT, note correcting screen size to 512×342. The generic table also contains 512×384; record the inconsistency and use the explicit screen-size note. Historical product facts, not measured CRT response.

## S10 · Commodore, 1084 Color Monitor User's Guide, 120V edition

[Open source](https://gona.mactar.hu/Commodore/monitor/manuals/1084_120V_manual.pdf)

Primary manual scan retrieved and visually inspected. Printed pp.1–2: NTSC, composite, separated luma/chroma, digital RGBI and analog RGB paths. Do not transfer its regional details to every PAL or S/P/D revision.

## S11 · Computer History Museum, PDP-1 Restoration Project: Spacewar!

[Open source](https://www.computerhistory.org/pdp-1/spacewar/)

Institution operating the restored system. Direct history and demonstration account. Describes points sent to the Type 30 display. Establishes why point-event input is relevant; does not supply phosphor calibration.

## S12 · Tektronix, US3600509A, controlled image persistence in a storage tube (1971)

[Open source](https://www.freepatentsonline.com/3600509.html)

Primary patent, indexed abstract and claims inspected. Stored electrical image, flood gun and nonstore operation. Direct page retrieval failed; full claims and applicability to a particular 4014 revision need follow-up. Supported independently by S20.

## S13 · Analog Devices, Video Basics / Basics of Analog Video

[Open source](https://www.analog.com/en/resources/technical-articles/basics-of-analog-video.html)

Manufacturer technical article, inspected. Signal families, luma/chroma and interfaces. Useful terminology for separating signal artifacts from tube effects. Later publication, used for stable technical concepts.

## S14 · MAME, HLSL Effects documentation

[Open source](https://docs.mamedev.org/advanced/hlsl.html)

Primary emulator documentation, inspected. CRT-related post-processing controls and configuration precedent. Useful for experiments and parameter comparison, not independent physical validation. Software availability/performance must be rechecked during stage 2.

## S15 · TroggleMonkey / Libretro, CRT-Royale documentation

[Open source](https://docs.libretro.com/shader/crt_royale/)

Primary shader-author documentation, inspected. Beam profiles, masks, resampling, geometry, and explicit realism/brightness compromise in bloom. Historical Cg details should not be assumed to describe current Mac/web support.

## S16 · NIST, Impediments to Reproducibility in Display Metrology, NISTIR 6591 (2001)

[Open source](https://www.nist.gov/publications/impediments-reproducibility-display-metrology)

Primary metrology report landing page/abstract, DOI 10.6028/NIST.IR.6591. Reflection, resolution and veiling-glare measurement limitations. Used to motivate controlled capture, not to claim this project has conducted measurements.

## S17 · W3C, A Standard Default Color Space for the Internet: sRGB

[Open source](https://www.w3.org/Graphics/Color/sRGB.html)

Primary technical proposal, inspected. Encoding/decoding and viewing assumptions. Establishes that sRGB is not exactly a single 2.2 power. Historical document, not a current browser implementation guarantee.

## S18 · ITU-R BT.1886, Reference electro-optical transfer function (2011)

[Open source](https://www.itu.int/rec/R-REC-BT.1886/en)

Primary standard catalogue, inspected. Modern studio reference relevant to tone reproduction. Included as a temporal boundary: not historical evidence for every 1960s–1990s monitor.

## S19 · Sony, Product & Technology Milestones: Television

[Open source](https://www.sony.com/en/SonyInfo/CorporateInfo/History/sonyhistory-c.html)

Manufacturer history, inspected. TV8-301 (1960), KV-1310 (1968), Trinitron's combined gun/grille design. Promotional comparative-brightness claims are not used as calibration data.

## S20 · Tektronix, 4014 and 4014-1 User's Manual, preserved transcription

[Open source](https://manualzz.com/doc/19743966/tektronix-4014--4014-1-computer-display-terminal-user-s-m...)

Primary manual content hosted by a third party, inspected. Sections on storage display, erase and operating modes. A 1977 revision is visible. For engineering follow-up, service manual 070-2303-00 is catalogued at https://manx-docs.org/details.php/5%2C16289 .

## S21 · Atari, Wells-Gardner Quadrascan Color X-Y Display Service Manual, TM-183

[Open source](https://www.manualslib.com/manual/4099003/Atari-Wells-Gardner-Quadrascan.html)

Primary manufacturer/service manual mirror, overview and section listing inspected. Establishes color X-Y display branch. Detailed timing/current curves and exact K6100 variants remain follow-up work.

## S22 · Imatest, How to compute resolution in TV Lines (TVL)

[Open source](https://imatest.atlassian.net/wiki/spaces/KB/pages/11416109370)

Primary measurement-software vendor explanation, inspected. TVL definition in line widths per picture height. Supports distinguishing horizontal resolving ability from raster height.

## S23 · IBM, RT PC Guide to Operations, second edition (September 1986)

[Open source](https://www.bitsavers.org/pdf/ibm/pc/rt/75X0178_IBM_RT_PC_Guide_to_Operations_2ed_Sep86.pdf)

Primary manual, indexed display section inspected. Printed p.3-5 distinguishes brightness and contrast controls of the 5151. Model identity/appearance corroborated by the owner photograph; decay and tube designation not verified in v1.

## S24 · DEC, VT100 original manual scans, Bitsavers catalogue

[Open source](https://bitsavers.org/pdf/dec/terminal/vt100/)

Archive of primary manuals. Catalogue inspected. The 1980 and July 1982 technical manuals allow future cross-checking of the S06 transcription. Directory also contains a VT100 running WPS-8 photo.
