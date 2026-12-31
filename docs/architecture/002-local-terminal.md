# A local terminal behind the tube

The first part of the 16 December 2026 proposal is implemented in [Afterlight Terminal](../../apps/terminal/README.md) as of 17 December. The browser studio's **Type** view remains an in-memory scratchpad.

## First slice · run the real CLI

The host runs the account's login shell with `-l` in [node-pty](https://github.com/microsoft/node-pty). Each window owns a map of sessions. A tab ID routes messages to one PTY and a generation number rejects stale messages. The host removes each tab on PTY exit and closes the window when the last tab ends. Shells start at home unless `--workspace` selects a directory. ⌘N reuses the initial folder and ⌘O opens a separate shell through a native folder picker. The renderer can request a terminal size and cannot choose an executable, arguments or directory string.

The first prototype launched the installed [Codex CLI](https://developers.openai.com/codex/cli/) or [Claude Code](https://code.claude.com/docs/en/cli-reference) without arguments, passing selected provider variables. These shortcuts added no agent protocol. Starting in the shell keeps the user's shell configuration and prompt available before and after a CLI session. Provider-specific environment forwarding and binary detection were removed. The [local app build](../../apps/terminal/README.md#build-and-distribution) includes no agent installation or credentials.

Following [Electron's security guidance](https://www.electronjs.org/docs/latest/tutorial/security), the isolated, sandboxed page loads allowlisted local assets through a [private protocol](https://www.electronjs.org/docs/latest/api/protocol). A narrow preload bridge sends events to the window's main frame. IPC verifies that frame, the active session and grid bounds. There is no daemon, HTTP listener, application transcript, automatic link opener or OSC clipboard integration. The child still runs as the local user. A confirmed stop sends SIGHUP to the direct child and escalates to SIGKILL after 1.8 seconds if necessary. Deliberately detached processes can outlive it.

[xterm.js](https://xtermjs.org/docs/guides/security/) handles VT parsing, the alternate screen, cursor, selection, scrollback, composition and bracketed paste. Its WebGL addon redraws the terminal, including indexed and true colour, font styles and wide glyphs. The first implementation sampled that canvas. The current CRT reads xterm cells directly into its own signal raster. See [measurements](../experiments/22-terminal-background.md) and the [saved machines proposal](003-saved-machines.md). Inverting the same spherical projection maps mouse events back to cells. The text area and accessibility layer stay in the document. Direct text bypasses the CRT without restarting the PTY.

After a changed xterm frame, the cabinet runs its linear-light pipeline. Static pictures request no idle animation frames. The host tracks unparsed output in UTF-16 code units, pauses PTY reads above 256 Ki and resumes below 64 Ki after [xterm write acknowledgements](https://xtermjs.org/docs/guides/flowcontrol/). Input is chunked without splitting surrogate pairs. Resize changes both ends of a live session. Stale input and acknowledgements have no effect on a replacement process.

### Tabs and controls · 25 December 2026

Each tab keeps a live xterm instance. Only the active one attaches its WebGL addon to the shared CRT. On a switch the renderer disconnects listeners, resets the phosphor history and uploads the new text in full. Hidden tabs continue parsing and acknowledging output. A window close confirms all live children together. Direct text remains available after context loss.

Revealing the toolbar leaves grid dimensions alone. Explicitly pinning it reserves space. A flat projection uses the same signal, beam and persistence stages and bypasses the cabinet, glass and curvature. The overflow menu samples cumulative Electron CPU and the active CRT’s draw count once a second while visible. [Resolution and measurement notes](../experiments/21-terminal-tuning.md) describe the tradeoffs.

### Local validation · 17 December 2026

* Before the launcher was removed, on Apple Silicon, Electron 45.8.1 with xterm 6 and node-pty 1.1 started the installed Codex 0.177.4 and Claude Code 2.1.332 side by side. Codex displayed an update notice and a prompt. Claude displayed its workspace trust check. No agent message was sent and no trust decision was made. Authentication, tool parity and real model turns remain unverified.
* The [PTY test](../../apps/terminal/test/host.test.cjs) covers launch restrictions, a real TTY, dimensions, over 300,000 characters, flow control, session boundaries, normal exit and hangup. The [desktop test](../../apps/terminal/test/desktop.mjs) checks direct shell startup, separate folder windows, four cabinets, physical and on-screen interruption, UTF-8, alternate screen, multiline paste, curved selection, copy, resize, 8,000 lines of output, automatic tab and window closure and graphics context loss. Clipboard events use synthetic data.
* A local zsh probe in Close-up at 98 × 32 sent 28 individual letters through xterm input at 110 ms intervals. Elapsed time until submission of the next CRT draw had a median near 3 ms and a maximum of 10.4 ms. This measures the local echo and JavaScript submission path. Hardware input, GPU completion, panel latency and model response time are outside it.
* For the first interactive trial, inspect a read-only diff with the CLI of your choice. Compare RGB and plain text, try accepting and declining a permission request, and verify your own input method. No claim is made about complex IME composition or physical CRT calibration.

### Keyboard response · 17 December 2026

The original desk created a Web Audio context during the first keydown and suspended it after 15 seconds of inactivity. The updated desk prepares the output when the keyboard and sound bank are ready, asks for a 1 ms [latency hint](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext), and keeps it available while the desk is visible and unmuted. This trades some idle power for response. A browser may still require a gesture to resume audio. The [recorded samples](../../lib/crt/cabinets/sounds/README.md) are aligned once on decode. Only the release of a very short tap is deliberately deferred.

A local probe compared commit `448f77c` with the updated desk on Apple Silicon using Electron 45.8.1, the Terminal 74 cabinet, 48 kHz and muted playback. In each of three fresh processes per version, Playwright pressed A twelve times, holding for about 205 ms and waiting 250 ms between taps. Timing starts at the keydown timestamp. A parallel analyser on the source node polled for 17.6% of the contact peak at 1 ms requested intervals. Timer jitter and random sample choice affect results.

| Probe | Original | Updated |
| --- | ---: | ---: |
| First strike, median of three starts | 217.6 ms | 7.5 ms |
| Subsequent strikes, median of 33 | 10.2 ms | 4.5 ms |
| First strike after a 15.7 s pause, individual observations | 38.9 ms | 4.9 and 5.1 ms |
| Reported base latency | 5.33 ms | 2.67 ms |
| Reported output latency during typing | 32 ms | 24 ms |

These are in-process measurements and [output estimates](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency). Neither physical switch travel nor the time until a sound reaches a listener was measured. The rows describe overlapping stages and should not be added.

**Revised 31 December 2026.** An always-open output kept an idle window busy: about 4.1% of a core over seven seconds, against 1.0% with the context suspended (hidden window, one run, Apple Silicon). The output now rests 30 seconds after the last key and wakes on the next key, when the window regains focus or when the desk is shown again. It is still prepared ahead of the first key. With a real device at 1% volume, the strike reached an analyser on the source node 2.2 to 3.9 ms after keydown while awake (eight taps) and 8.6, 9.1 and 12 ms after at least seven seconds suspended. The time until sound leaves the speaker was not measured.

## Second slice · a conversational console

For a quieter daily briefing, build a separate transcript view over the [Codex app server](https://developers.openai.com/codex/app-server/). Launch over stdio, initialize, start or resume a thread, start a turn and render streamed text and tool events. Give tool calls, errors, permission requests and cancellation explicit UI states. Keep an unambiguous indication of whether the agent is waiting, acting or asking for approval. A restrained amber or green terminal with a single live status lamp would fit the existing cabinets.

[MCP](https://modelcontextprotocol.io/docs/learn/architecture) supplies tools and resources to the agent host. The conversation still needs a client. Start with one read-only calendar tool exposed through the selected host's own [Codex](https://developers.openai.com/codex/mcp/) or [Claude Code](https://code.claude.com/docs/en/mcp) configuration. Try a morning question about today's agenda, show which source was consulted and make missing permission explicit. Keep calendar events out of project files. Check each integration under that user's account before promising parity with a desktop client. A separate CLI process can have different credentials, extensions, sandbox rules or workspace access.

**Decision** — validate the PTY first. It covers both agents with one terminal implementation. A custom transcript is worthwhile only if the desired conversational experience warrants maintaining a second client. Defer voice, cross-device remote access and any write-capable agenda tools.
