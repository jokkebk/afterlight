# Terminal redraw and memory experiments

29 December 2026. Apple M3 Pro, 36 GiB memory, hidden Electron 45.8.1 test window with background throttling disabled, muted, temporary home. Original baseline a8856ee. These short tests isolate mechanisms. They do not measure display latency or battery life.

## Separate text changes from animated effects

In Terminal 74 Monitor at forced 2× and 78% effect strength, fill each row with ASCII to one column short of wrap. Replace the character at row 12, column 12 on 42 successive callbacks. Exclude six warm-ups. Measure Frame.update separately from WebGL submission. For a 160 × 48 signal, Afterglow fell from 2.0 ms median to approximately 0.1 ms, Worn out from 1.8 to 0.1 ms. The byte range shrank from 3,379,200 to 70,400 per edit. Clean was already at one row. The beam and timed effects still process the whole picture when needed.

Run the desktop suite with --retina --picture --variations. The regression test reconstructs the source from actual texture uploads, checks it against full reconstruction for two animated themes, verifies noncontiguous background edits and exercises hidden and unfocused returns. A visible blurred window coalesces output at about eight draws per second. Hidden CRT views stop drawing. Focused animation preserves the selected motion rate.

## Is rendering xterm twice worth it?

In an isolated variant, omit WebglAddon for the active tab and hide xterm DOM text with opacity zero in CRT views. The CRT continues to use its own WebGL pipeline. Two tabs, Clean 80 × 24, 36 alternate clicks with three callbacks between clicks and six warmups. The synchronous switch handler fell from 10.7 ms median and 32.1 ms p95 to 1.8 and 3.1 ms. This excludes the wait until presentation.

For sustained output, use Clean 160 × 48, 15 warmup writes, then 80 full-screen coloured ANSI writes at 50 ms intervals. Change numbers on every row on each write. Initial paired Electron CPU totals over four seconds were 1,041 and 1,031 ms for stock versus 1,143 and 1,205 ms for transparent DOM rows.

A repeat with Chromium Performance metrics compared stock, transparent DOM and display:none on the DOM text rows, then reversed the order. Counts of inserted nodes came from a separate 10-write MutationObserver sample on .xterm-screen.

| Renderer | Layouts per 80 writes | Layout time, ms | Style recalculation, ms | Nodes added per 10 writes |
| --- | ---: | ---: | ---: | ---: |
| xterm WebGL | 0 | 0 / 0 | 2 / 2 | 0 |
| DOM, opacity zero | 80 | 73 / 84 | 32 / 35 | 970 |
| DOM, display none | 0 | 0 / 0 | 17 / 14 | 970 |

Transparent rows still incur layout and style work. Hiding them from layout removes that cost while DOM mutations persist. Script times and total CPU varied enough that this explains one source of overhead, not a reliable ranking. Keep WebGL for now. Check direct text, composition, accessibility, mouse projection and the delay to first correct pixels before considering a change.

For a separate background run, dispatch blur after setup and keep the same 20 Hz workload. In original/updated/updated/original order CRT draws were 80/32/32/80. App CPU times were 798/830/486/564 ms, too variable to infer an energy saving. The test drives xterm directly. Parsing remains active even when the CRT skips presentations.

## Memory

A separate 1× run opened one Terminal 74 Monitor and toured all seven cabinets, returning to the first. Electron working sets in MiB were renderer 285 → 917 and GPU helper 170 → 352 after three seconds at rest. The renderer includes decoded images, transient buffers and Chromium allocation behavior. The process numbers can share memory and do not give a unique physical footprint. The RGBA16F cabinet textures themselves have a logical combined size of about 395 MiB per fully populated renderer, computed from the actual image dimensions. A window that stays on one machine only loads its cabinet.

No swap was used when the host was sampled. Keep the cache until a multiple-window pressure test justifies eviction. Compare one fixed machine, repeated tours and several windows after a longer settle. Measure physical footprint and switch-back latency before choosing a two-entry cache. Avoid allocating additional live CRT contexts to represent background sessions.
