# Effects after the first library extraction

9 September 2026. This is an implementation backlog, not a fidelity score or a commitment to reproduce another program's shaders.

CoolRetroTerm exposes bloom, RGB offset, static noise, jitter, horizontal sync disturbance, flicker, a moving luminous line and a fading image-history effect, alongside curvature and frame controls. Verified from its [application settings](https://github.com/Swordfish90/cool-retro-term/blob/master/app/qml/ApplicationSettings.qml) on this date. Its controls describe an aesthetic terminal treatment; their names do not by themselves identify calibrated CRT mechanisms.

Our repository already explores beam width, persistence, color masks, PAL signal artifacts, projected glass, reflections and screen-driven cabinet light. Availability is uneven across apps: Phase Break initially exposes the motion path, while the reader/studio expose other stages. Making effects composable is part of closing the experience gap.

## 11 September update · Aster 73

The requested texture/instability family moved ahead of bloom and convergence. [Aster 73](../../experiments/texture-lab/README.md) now exercises shared `createEffects` signal and surface passes with independent controls, deterministic time, subtle/exaggerated presets, and a fictional 1970s chassis. The rolling band is explicitly an artistic interference envelope, not healthy raster behavior or a camera-shutter simulation. These effects are opt-in; the original game and reader presets retain their previous behavior. Bloom, convergence and further public renderer integration remain open.

## Original recommended order

1. **Bloom/scatter as a reusable optical stage.** Provide visible light spread beyond the beam footprint, with restrained defaults and a separate amount/radius from beam softness. Reuse the existing optics research where applicable. Keep phosphor emission, glass/environment scatter and camera bloom distinct in the model and docs. Compare bright isolated points on black, broad fields and text legibility; do not make a low-resolution blur the explanation for every glow.
2. **Convergence / RGB displacement.** A small per-channel spatial offset adds a useful family of appearances. Define offsets in source or physical screen units, test neutral bypass and edge behavior, then consider spatially varying convergence. The already existing PAL color crosstalk is a different stage.
3. **Optional display instability.** Add independently controlled grain/noise, luminance fluctuation and line displacement with a seeded time-dependent source. Distinguish reception noise, deflection instability and camera artifacts. Keep the healthy-display preset stable and reduced-motion behavior explicit. Test the same simulation time at different browser cadences.
4. **Long-lived screen state.** Separate transient phosphor afterglow from image retention, phosphor wear and simulated burn-in. A fading previous-frame texture is not evidence of permanent burn-in. Only add stateful wear when there is a concrete use case and clear reset/persistence behavior.

The first two have the best immediate visual return and can operate independently of the game. Defer decorative startup/shutdown and moving scan-band effects until their intended target is stated; a rolling photographic band should not silently become healthy monitor behavior.

## Boundary to preserve

Effects belong in the display library, with source-independent deterministic fixtures. The Breakout polarity mechanic, brick particles and sound belong in the game. A display effect must not affect collision, scoring or input replay. Reader presentation must continue to preserve native selection and document semantics.
