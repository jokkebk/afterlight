# PAL active-picture signal study

The visual studio now has a **C64 · PAL on a 1702** look, independent RGB / separated Y/C / PAL composite choices, and controls for chroma bandwidth, decoder crosstalk, line averaging, carrier phase and color level. **Compare RGB reference** bypasses only the signal stage, retaining the palette, phosphor, exposure and cabinet. The separate Source pixels button bypasses the whole display presentation.

The pipeline is: authored or local image → source resolution/palette constraints → encoded RGB appearance → sampled carrier and decoder → decoded RGB → transfer/excitation → phosphor → glass/cabinet → sRGB output. This adds signal degradation between the source conversion and the existing light model. The 1702 and RGB comparison are appearance tools; selecting RGB does not imply a historical RGB input on that monitor.

Run the studio with `python3 experiments/cabinet-lab/serve.py` and open <http://127.0.0.1:8771/experiments/cabinet-lab/>. Under On screen, **Signal patterns** provides fine grayscale columns, a nearly equal-luma color edge, alternating colored rows and diagonal detail. Use Full RGB to retain its finest detail; C64 multicolor conversion intentionally merges horizontal pixel pairs and constrains cell colors.

## Authored model: pal-active-1

`model.mjs` is an independent, synchronous CPU transform on opaque RGBA bytes. RGB is a byte-exact copy. For Y/C and PAL:

1. Treat input bytes as nonlinear RGB appearance, computing Y′ = .299R′ + .587G′ + .114B′, U = .492(B′ − Y′), V = .877(R′ − Y′).
2. Hold each source pixel over four samples. Use an assumed PAL C64 pixel clock of 7.881989 MHz and a carrier ratio of 9/16 cycle per pixel (about 4.433619 MHz). These are model timing parameters, not browser frame rates. Extend each edge by 112 held samples to keep the filter support outside the visible picture.
3. Filter chroma with a normalized, symmetric 49-tap Blackman-windowed sinc. The bandwidth knob controls its nominal cutoff, with a broad transition band from this short kernel. Filter luma with a 25-tap kernel at .115 cycles per oversample (about 3.63 MHz). The filters are authored approximations, not measured 1702 electronics.
4. Encode C = U cos θ + (−1)^line V sin θ, then composite = Y′ + C. θ advances by 9/16 cycle per source pixel, half a cycle per row, and a user phase offset. The row advance is inferred from a 504-pixel-clock line and the chosen carrier ratio. It does not simulate sync or burst locking.
5. Synchronously demodulate the known carrier, low-pass U/V, and estimate luma by subtracting the reconstructed carrier and filtering. A second decoder uses C alone. The **crosstalk** knob interpolates between the separately known channels and composite decoding; this is an artistic control, not a measured comb-filter specification. Y/C always uses the separated channels.
6. Average four samples into each output pixel. Blend chroma with the previous decoded row, up to a half-and-half average. The first row uses itself. Invert the matrix, clip and quantize once to output RGB bytes. The existing transfer stage then converts these bytes into light excitation.

Carrier phase changes the alignment of the source and carrier together; it is not an NTSC hue-error control. Color level scales chroma before encoding. At zero crosstalk, PAL and Y/C coincide. Selecting RGB bypasses bandwidth, saturation and all other signal controls. The comparison button also bypasses them without discarding their values.

This is actual sampled modulation/demodulation, but **not a VIC-II voltage reconstruction or calibrated PAL receiver**. Re-encoding the existing Colodore RGB palette is deliberately an appearance approximation: chip-specific luma/chroma levels and the palette's own display transfer are not recovered. There are no borders/blanking, sync, burst recovery, RF noise, interlace, frame-to-frame carrier progression, Hanover-bar phase errors or NTSC path. Studio frames are held progressive images, separate from the timing lab's timestamped raster model.

## Research provenance

Read on 8 September 2026:

- [Pepto: Calculating the color palette of the VIC II](https://www.pepto.de/projects/colorvic/) describes a measurement-informed luma/chroma model, chip revision differences and display-transfer assumptions. It also discusses prior-line chroma mixing. This is the clearest route for a later native indexed-color input; our new signal code does not reproduce its chip-level generation.
- [Colodore](https://www.colodore.com/) supplies the existing project's C64 appearance palette and a useful visual reference for softened low-resolution color. Its RGB palette is an input to this study, not proof of our decoder's accuracy.
- [Christian Bauer: The MOS 6567/6569 video controller (VIC-II), §2.3 and timing tables](https://github.com/martinpiper/C64Docs/blob/master/VIC/vic-ii.txt) documents approximately 7.88 MHz PAL pixel timing, eight pixels per bus cycle and PAL raster organization. Our precise carrier ratio and simplified phase schedule remain explicit modeling assumptions.

No reference screenshots or emulator source code were copied. Photos, a vectorscope/oscilloscope capture, and a documented hardware test setup would be needed to compare actual output meaningfully.

## Validation and performance

Run `node experiments/signal-lab/test-model.mjs` for ten groups covering bypass, neutral levels, filter symmetry, color interiors, bandwidth, false color, phase, line averaging and invalid parameters. `node experiments/signal-lab/measure.mjs` repeats a 320 × 200 grayscale-detail benchmark; the saved JSON includes machine/runtime, model hash and all samples.

On Apple M3 Pro / Node 22.16, the saved five-call median is approximately 105 ms for PAL and Y/C after one warm-up. A studio run in Chromium 152 measured about 126 ms for the signal stage. These are CPU reference times, exclude palette conversion and CRT work, and establish neither GPU time nor frame rate. The studio now uses the GPU implementation described below; palette conversion can still limit scene playback. The default is paused.

Profile integration is checked in `../cabinet-lab/signal-checks.html`: render comparisons, file export/import, exact frame restoration, malformed-profile rejection, local-image matching and procedural geometry. These checks verify our implementation and contract, not physical fidelity.

## GPU implementation and device benchmark

`gpu.mjs` implements the same model with four WebGL2 passes and reusable textures. The studio consumes the decoded RGBA8 texture directly for GPU excitation and beam-band preparation; it performs no signal readback during normal rendering. RGB comparison samples the original byte texture. Controls, quantization boundaries, profile version and output resolution are unchanged.

Open `validate.html` on the local server for CPU/GPU accuracy comparisons and separate timer-query measurements of the signal, phosphor, housing and full update. The [public device benchmark](https://joonaspihlajamaa.com/share/crt/signal/validate.html) can save a report from a phone or tablet. It does not upload reports. The local research endpoint retains authored validation records. GPU timers are optional; missing or disjoint samples are never presented as CPU-derived GPU times.

The [GPU findings](../../docs/experiments/14-gpu-signal-findings.md) record the speedup, one-byte signal agreement, final-image comparison and remaining costs. Desktop viewport and graphics-failure tests do not establish mobile hardware performance.
