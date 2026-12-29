# GPU signal pipeline · 8 September 2026

The studio now keeps source bytes on the GPU through PAL decoding, excitation, brightness-dependent beam preparation and the existing phosphor/cabinet rendering. The CPU signal implementation remains the numerical reference. Version 1 looks and their parameter meanings are unchanged.

## What changed

The signal implementation uses four passes: filtered Y′/U/V at four samples per source pixel; carrier modulation and filtered synchronous decoding; luma reconstruction and reduction to source resolution; then prior-row chroma averaging and byte-quantized RGB output. Float intermediate targets preserve the CPU model's signed chroma and ringing. Carrier phase is reduced to a short periodic interval to avoid large-angle float error. The decoded result is an RGBA8 texture, preserving the existing byte boundary before excitation.

A new color-renderer entry point consumes that texture directly. It applies transfer, tint, drive and beam-band weights on the GPU, with the same per-gun or shared monochrome spot rules as the CPU. Each band's vertical pass writes directly to its final target. This removes normal-frame signal readback, CPU excitation/band construction, five float source uploads and five full-resolution framebuffer copies. The older CPU-prepared entry point remains available for comparisons and other experiments.

Signal textures are reused across parameter updates. Changing room light or exposure still reuses the phosphor result. RGB bypass and the RGB comparison use the original byte texture. No resolution reduction, stronger artifacts, half-float signal approximation or altered profile settings were introduced.

## Accuracy

The [final numerical report](../../experiments/cabinet-lab/results/validation-20260908T110749263499Z.json) passes 15 cases. Ten cover black/gray, byte-exact RGB, color edges, line averaging, monochrome detail and extreme bandwidth/phase/saturation combinations. Signal output differs from the CPU reference by at most one 8-bit level; the largest changed-channel fraction is 0.001953125%. Five cases isolate the new excitation and beam preparation against the existing CPU-prepared path, including both transfer functions and RGB/green/amber displays. Maximum linear-light difference is 8.35e-7.

The saved [GPU postcard](../../experiments/cabinet-lab/results/capture-20260908T110906563249Z.png) was also compared with the prior [CPU postcard](../../experiments/cabinet-lab/results/capture-20260908T104123123888Z.png). Across the 1200 × 1080 final RGB image, ten channel values differ, each by one byte level. The [comparison metrics](../../experiments/signal-lab/gpu-image-comparison-20260908.json) record this separately from the signal-only tests. Numerical agreement is not physical calibration.

Seventeen profile checks still pass, including exact frame restoration after save/load. Twelve device-layout/failure checks pass: 390 × 844 and 820 × 1180 desktop iframe layouts, signal controls, C64 PAL moving frames, simulated context loss, unavailable WebGL2 and unavailable float rendering. A graphics failure leaves a plain source preview, disables unusable actions and explains that reloading is required. Spatial GPU (10), reader GPU (6), and the existing signal/spatial/color/cabinet/Markdown Node checks pass.

## Measured costs

Chromium 152 / WebGL2 on this desktop, device-pixel ratio 2, 320 × 200 source, 960 × 720 phosphor and 1200 × 1080 cabinet. Three warm-ups and eight samples per GPU measurement; no palette conversion, readback or download is included. Timer queries measure GPU execution; CPU submission is reported separately. The CPU reference has one warm-up and five measured calls.

| Stage | Final run median GPU time | Median CPU submission |
|---|---:|---:|
| PAL signal, four passes | 1.50 ms | 0.20 ms |
| Excitation and five phosphor bands | 2.58 ms | 0.10 ms |
| Housing means and cabinet composition | 1.55 ms | 0.10 ms |
| Complete update, including byte upload | 7.03 ms | 0.60 ms |

The same run's CPU signal reference takes 111.9 ms. Earlier runs measured 2.31–2.47 ms for the GPU signal and 6.49–8.23 ms for a complete update. The second run overlapped the moving-scene device checks; the final timed stages ran after those checks. Browser/compositor activity and scheduling are not controlled laboratory conditions. Independently timed stage medians need not sum to the end-to-end median; these measurements do not establish frame rate or physical display cadence.

C64 PAL orbit-frame preparation still costs roughly 22–45 ms of synchronous CPU work in the device harness, including scene generation, palette fitting, upload, submission and DOM updates. The first postcard preset also rebuilds weights and performs palette conversion. Source conversion is therefore a remaining interactive-animation cost even though signal decoding no longer blocks JavaScript. Source CPU time is now separately visible in the studio status. Existing paused-by-default, held-frame playback and its 24-update ceiling are retained.

## Phones and tablets

The [public device benchmark](https://joonaspihlajamaa.com/share/crt/signal/validate.html) runs the same accuracy and timer-query tests, records capability/viewport information and can save a JSON report. Missing/disjoint GPU timer samples remain unavailable rather than being substituted with CPU time. Public results are local until the user downloads and shares them; only the local research server saves reports automatically.

The viewport checks establish layout behavior, not touch-device or mobile-GPU compatibility. No actual iPhone, iPad, Android phone or tablet was tested here. WebGL2 and renderable float textures remain requirements. The fixed-size phosphor targets, five output bands and cached cabinet bakes can be substantial memory costs on mobile hardware, even when CSS displays the monitor at a small size.

The next optimization should be guided by those device reports: avoid unnecessary source palette refitting, then evaluate target allocation/precision and adaptive render resolution against numerical and image comparisons. Reducing memory and pixel work is likely more useful than further shaving the already small JavaScript signal submission cost; that is an inference from this pipeline's structure, not a mobile measurement.
