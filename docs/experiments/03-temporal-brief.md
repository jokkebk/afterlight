# Experiment 02: event timing and persistence

## Decision

Can a small GPU state reproduce a direct event-history reference while preserving emitted energy across different output cadences? Separate this numerical question from the product choice to provide a stable reading mode.

## Declared model

A source refresh deposits excitation energy `E = drive / sourceHz` into each source cell. Its emission response is `h(t) = exp(-t / tau) / tau` for nonnegative time. The response has unit integral. Thus a steady source's long-term mean light does not change merely because the output is evaluated more often.

Events are timed across a progressive raster: `t(k,x,y) = k / sourceHz + (y + (x + 0.5) / width) / height / sourceHz`. The model uses the entire source period for active scanning. It omits blanking, interlace, electrical load, current-dependent spot shape and measured phosphor spectra. Source-frame content is sampled at the start of that source frame. A single common decay constant is used for all cells and color channels.

The 2 ms and 24 ms guided presets illustrate short and longer decay. They are not calibrated phosphor identities. Validation also uses 16 ms and 60 ms examples.

## Reference and recurrence

The CPU reference directly sums every source event before the end of the requested interval, starting from a black screen at time zero. For an event at `te`, its contribution to the interval's emitted energy is:

`E * [exp(-max(a-te,0)/tau) - exp(-(b-te)/tau)]`, for `te < b`.

Divide total interval energy by `b-a` to obtain mean emitted radiance. The implementation uses `expm1` where useful to reduce cancellation.

The GPU stores emitted radiance at the beginning of each interval. For interval length `dt`, old state `H` contributes energy `H * tau * (1-exp(-dt/tau))` and decays to `H * exp(-dt/tau)`. Add the exact endpoint state and partial-interval energy contributions of events in `[a,b)`. Interval boundaries must count an event exactly once.

One RGBA32F state texture is read, another is written, and a second render target receives interval-mean light. The prototype duplicates the scalar result across RGB channels for integration with the existing spatial renderer. A production monochrome implementation could use narrower formats. The event loop permits up to 16 candidate source events per output interval, with a guard on interval length.

## Why source-sized state is valid in this slice

The spatial reconstruction is fixed and linear, and every source cell has the same temporal response. Under those assumptions, temporal filtering of source excitation can precede the spatial operator. This keeps history at 192 × 120 while the final spatial image is rendered at 576 × 360. This ordering needs reconsideration for spatially varying decay, current-dependent beam profiles, nonlinear effects or state attached to physical phosphor elements.

## Compared experiences

- **Exposure-integrated persistence:** the GPU recurrence outputs interval-mean emitted light.
- **Instantaneous sample:** same event/state calculation, but display radiance only at the interval endpoint. This intentionally tests the consequences of omitting exposure integration.
- **Stable reading / no afterglow:** display the current source image without persistence. This changes the presentation model intentionally; it is not an approximation claimed to match the pulsed CRT model.

## Playback and measurements

The selected output cadence defines simulation intervals. Playback advances these intervals against browser callback time and may skip presenting intermediate simulated intervals. This control does not set the physical panel refresh rate. The browser callback-rate readout is explicitly not a panel measurement. Playback pauses when the tab becomes hidden and clears history at each two-second loop.

Numerical checks compare linear values before viewing exposure, clipping and sRGB encoding. GPU thresholds are maximum absolute error below 0.001 and RMSE below 0.0001 for these fixtures. These provisional floating-point agreement thresholds are not physical-fidelity tolerances.

The CPU energy sweep uses seven output rates, three decay constants and two source fixtures, for 42 cases. GPU agreement tests cover a short pulse, scrolling with mismatched cadence, long decay, steady short decay, and jittered intervals. GPU timing covers only the temporal update at 192 × 120, excluding spatial reconstruction, readback, display and browser scheduling.

The model builds on [the technical groundwork](../research/01-technical-groundwork.md), especially the event-energy normalization and output-display limitations. No new model-specific physical calibration is claimed.
