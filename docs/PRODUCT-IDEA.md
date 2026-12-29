# Product idea

## Intent

Create a library that makes it fast to build things that look and behave as though they run on old CRT displays. Research should explain the visible result through the underlying technology. The simulation can use efficient approximations, provided their limitations are understood and the result is convincing.

The historical scope is principally the 1960s through the 1990s: point-plot displays, oscilloscopes and vector monitors, storage terminals, monochrome text terminals, consumer televisions, home-computer monitors, arcade displays, and high-resolution computer monitors.

## Intended applications

- A browser-based Markdown reader is the initial proof-of-concept candidate.
- Retro-looking games should be able to supply their own graphics without implementing a CRT simulation.
- Emulator hosts should be able to preserve native resolution, aspect ratio, timing, and signal characteristics when the emulator exposes them.
- Rich scenes may include a monitor chassis, curved tube, reflective glass, and screen light illuminating the frame.
- Everyday applications should also work with a flat, full-window image, subtle light effects, and no frame or distracting instability.

## Product principles

**Optional presentation layers.** Curvature, glass, chassis, ambient reflections, and frame illumination must not be prerequisites for beam shape, phosphor behavior, or signal effects.

**Coherent presets and independent controls.** A preset should describe a plausible display, source signal, operating condition, and viewing setup. Users may override it for practical reasons. A deviation should be expressible without losing the identity of the base preset.

**Realism has several dimensions.** Spatial detail, temporal behavior, signal reconstruction, and physical surroundings can have different quality levels. One global realism slider would conceal useful choices.

**Healthy displays matter.** Clear text and stable geometry are legitimate CRT appearances. Damage, bad tuning, weak reception, and camera artifacts should have explicit provenance and controls.

**Applications remain usable.** For the reader, search, selection, copy, links, keyboard navigation, zoom, and accessibility belong in the eventual acceptance criteria. Source content and simulated display resolution are separate concerns.

## Project stages

**Current position, 9 September 2026:** the research release, reference labs, GPU PAL processing, cabinet studies and Afterlight reader are implemented. Phase Break now exercises a small experimental raster API in `lib/crt/`, with independent game logic and new application code in `apps/`. Existing labs share the extracted spatial/motion implementations through compatibility imports. Continue extracting interfaces as concrete consumers need them; the reader's held-viewport adapter and the studio's signal/cabinet path remain separate integration work. Production platform selection, a stable public library API and physical calibration remain open. See the [application/library boundary](architecture/001-applications-and-library.md) and [effects roadmap](research/07-effects-roadmap.md). The stages below describe the intended progression; work has crossed their boundaries as experiments answered integration questions.

1. **Technical research.** Deliver a causal model, effect catalogue, reference collection, candidate historical presets, validation methods, and a digestible presentation.
2. **Platform decision.** Compare a Mac implementation and web GPU implementations using measured prototypes on the actual machine and browsers. Consider both only after shared concepts and integration costs are understood.
3. **Abstraction and API design.** Define source contracts, simulation stages, quality levels, preset inheritance, color handling, timing, and application integration.
4. **Proof of concept and reusable framework.** Build the Markdown reader and at least one moving graphics fixture. Validate against a named reference before expanding to emulator and scene integrations.

## Boundaries of this first release

No native-versus-web decision, implementation performance claim, calibrated monitor preset, or production API is implied. Suggested equations and parameter names in the research are proposals for later experiments. An emulated computer, video encoder, physical tube, and photographed tube are distinct targets.

## Success criterion

Someone continuing this project should be able to choose an effect, understand its physical cause and applicability, find supporting evidence, implement a stated approximation, and know how to test whether it improved the result.
