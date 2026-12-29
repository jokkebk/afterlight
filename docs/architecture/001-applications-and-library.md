# Application and library boundary

Status: adopted for the first extraction, 9 September 2026. Public API remains experimental.

## Decision

Use `apps/<name>/` for complete maintained experiences, `lib/crt/` for independently copyable display code, and `experiments/` for research fixtures, reference implementations, comparisons and validation. Phase Break is the first application at the new location. Avoid creating an undifferentiated `contrib/` bucket for first-party apps; reserve that name for externally maintained optional integrations if such a policy becomes useful.

The dependency direction is `app host → public display API → renderer internals`. Game rules and its Canvas painter have no CRT dependency. The library does not import application code or experiment paths. Hosts own input, scheduling, semantic document layout, source rasterization, fallback and surroundings. An application supplies pixels and explicit source timing; display changes cannot change game physics or recorded input.

Extract the already validated spatial and motion implementations into `lib/crt/internal/`, retaining thin re-exports at their original paths. This gives old labs and new applications one shared implementation while preserving laboratory entry points and reference histories. Shader equations are unchanged in this extraction. Local servers and static packaging must include the library, and new validation records must fingerprint the implementation behind the compatibility imports.

## Why a narrow API

Phase Break needs fixed-cadence opaque raster frames. The initial API accepts byte-encoded sRGB or linear floats, explicit timestamps/durations, and source/output sizes. It owns GPU allocation, history and reconstruction. `submit` and `draw` are separate so a host can preserve every source event while presenting only the latest simulated interval. The convenience `present` combines them.

This is sufficient to exercise library usability without promising a universal renderer graph or public interfaces for every research branch. Variable output cadence, asynchronous emulator queues, texture inputs, signal decoding, RGB masks and cabinet composition need further integration. The original temporal engine remains independently testable.

## Reader and studio

Defer their physical moves. The reader retains semantic DOM selection/search and presents a held viewport; forcing it into a timed game adapter would hide a meaningful distinction. It also uses the color/signal/cabinet path, which this extraction does not yet expose. The studio still serves as a research workshop and includes baked asset provenance.

Both already share the newly extracted spatial code through compatibility imports. Once a held-source adapter and optional signal/presentation stages are consumed by another app, migrate the reader's adapter and then reassess directory names and routing. Preserve existing deployment URLs and experiment records. A count of applications alone is not a reason to standardize all internals.

## Consequences and next questions

- A consumer can copy only `lib/crt/` and import one entry point. A browser validation compares this API with the retained linear-input engine.
- Research references and current runtime implementation coexist under `internal/` for now. Separate those only when packaging size or clearer ownership warrants it.
- The decorative game surround stays application CSS. Reusing the baked cabinet compositor would require a proper presentation stage consuming the temporal output texture; it is not represented as completed work.
- A held-source entry point, explicit resize/reconfigure behavior, GPU texture input and independent timing deserve review with the next concrete consumer.
- No package publication, license selection, native-platform decision or stable semver contract is implied by this local extraction.
