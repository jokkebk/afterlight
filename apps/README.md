# Applications

Complete experiences that consume the CRT library belong here. Each owns its rules/content, input, UI, scheduling and any application-specific source rasterization. Shared display code belongs in `lib/crt/` and must never import an application.

- [Afterlight Terminal](terminal/README.md) runs Codex, Claude Code or a login shell behind the studio's CRT fronts. [Browser demo](terminal/README.md#browser-demo) runs the same UI with a simulated shell.
- [Afterlight double feature](afterlight-arcade/README.md): Starward alien defense and Sunskimmer side-scrolling flight, with original layered pixel art, realistic baked monitor housings, hidden Settings and five CRT picture presets per game.
- [ELIZAI](elizai/README.md): an atmospheric AI conversation game in an unbranded terminal cabinet with Aster effects, with four separate encounters, server-owned rules, contextual endings, synthesized sound and private session usage logs.
- [Phase Break](phase-break/README.md): a standalone Breakout variation and the first consumer of the public raster API. Its game and painter also work through native Canvas output.
- [Afterlight reader](../experiments/reader/README.md): an existing application, retained at its current path during the library extraction. Its semantic document layout and held-viewport behavior need a different adapter from the game's timed source frames.
- [Visual studio](../experiments/cabinet-lab/README.md): currently both an appearance workshop and an application. Its experiment name still describes its reference assets and validation duties.

Use `apps/` for maintained, complete applications, `examples/` if we later need tiny integration recipes, and `experiments/` for model comparisons and research fixtures. Reserve `contrib/` for optional external integrations if an actual contribution policy emerges; it would not describe the ownership or purpose of these first-party applications well.

Do not move every historical experiment to make the tree symmetrical. Revisit the reader/studio location when their rendering contracts are ready to consume the library directly, preserving public URLs and saved research provenance. See [the boundary decision](../docs/architecture/001-applications-and-library.md).
