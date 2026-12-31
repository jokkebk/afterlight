# Where the WebGL time goes

31 December 2026. Apple M3 Pro, 2× display, Electron 45.8.1, Terminal 74, baseline `aab1fc4`.

## Cost per picture

GPU milliseconds at full clock, from 120 or more blended repeats of each draw up to a one-pixel read. Blending keeps a tile GPU from culling the repeats. At normal load the clock is lower and the times are longer.

| Pass, Monitor view at 2329 × 1830 | ms |
| --- | ---: |
| Final composite | 0.60 to 0.63 |
| Housing spill | 0.03 |
| Downsampling, halo and signal together | 0.04 |

Removing parts of the composite one at a time saved: beam reconstruction 0.26, knob marks 0.02 to 0.04, halo and sRGB encoding 0.01 to 0.04 each. The housing textures made no measurable difference.

## Change

The beam filter read five traces with two fetches each. It now merges neighbouring traces into linear fetches, as it already did along the line: six reads, or four when the spot is tight (sigma under 0.4 traces). Knob marks are skipped outside their radius.

| Composite, ms | Before | After |
| --- | ---: | ---: |
| Monitor | 0.61 | 0.51 |
| Close-up | 0.95 | 0.73 |
| Display | 0.88 | 0.60 |
| Display, Worn out | 0.95 | 0.66 |

Across 19 still pictures (seven machines, mixed views, Clean and Worn out) the largest difference is 4 of 255. At most 0.21% of pixels differ by more than one step. Library, spatial model, unit, desktop and 385-case picture checks pass.

## Whole app

A log scrolling at 60 pictures a second, two four-second runs each, GPU share of wall time: Monitor 22.3 to 21.1%, Display 22.3 to 19.1%. Runs vary by up to three points. No change in power could be told from the noise.

## What does not help

One four-second run each, so only large effects would show.

- Dropping `preserveDrawingBuffer`, using an opaque canvas or `desynchronized`: no difference.
- Hiding the session stack, dials or all other page layers: no difference.
- Stopping xterm's own hidden drawing: about three points of CPU while typing, nothing while scrolling.
- Page JavaScript is about 3% of the main thread while typing and 7% while scrolling, before the browser's own work.

With a trivial composite the app still used over half its GPU time. Hiding the canvas cut GPU power from about 0.58 to 0.20 W. Most of the power therefore goes to presenting a Retina picture, which shaders cannot change. Fewer or smaller pictures can: a 0.5 megapixel canvas took GPU share from 13 to 9% in the same trivial test.
