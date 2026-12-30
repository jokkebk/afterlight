# Afterlight Terminal

A macOS terminal with seven CRT monitors. Each tab opens your account's login shell in your home directory. Type commands at the prompt. Afterlight works offline with no agent installed. The browser studio remains a scratchpad.

## Open

Open **~/Applications/Afterlight.app** on this Mac. Drag it to the Dock once to keep it there across updates. The folder icon beside the session count opens **Session**. It shows the starting folder and lets you end the current shell. Use **New window in folder…** (⌘O) to start a new shell in a chosen directory. **⌘N** uses the focused window's starting folder, even after `cd`.

**Move to the top edge** or press **⌘,** for controls. They disappear while typing or after you move away. Pin them to reserve space above the terminal. Entering full screen clears the pin. Press **⇧⌘P** for the [Themes gallery](#themes) or **⇧⌘E** to explore the current picture.

The **T** button beside the four CRT views becomes **Back to CRT** in Direct Text. Click it or press **⌘0** again to return to your previous CRT view with its zoom and pan intact. The Mac’s **View** menu also lists all four views (⌘1–⌘4). If the graphics renderer fails, Direct Text keeps your shell running and the toolbar hides the unavailable return button.

**⌘T** or **+** starts an independent login shell in the window’s starting folder. Switch with **Ctrl+Tab**, **Ctrl+Shift+Tab**, **⇧⌘[** or **⇧⌘]**. Each tab keeps its running programs, scrollback and terminal title. All tabs share the monitor, picture, view and grid. **⌘W** closes one tab and **⇧⌘W** closes the window. Closing live sessions asks for confirmation.

In **Session**, choose **Save machine as…** to keep a named snapshot of the current cabinet, picture, view and grid. Optionally remember this window’s starting folder. **Open saved machine…** opens a new window with one fresh login shell; it does not restore tabs or commands. A saved Fit window grid is calculated for the new window before the shell starts. If its folder is unavailable, choose a replacement or cancel. Duplicate names are allowed; Delete removes only the saved entry, not a running window. Names and folders stay in the local desktop library and are not included in shared machine PNGs.

**Session stacks** show this window's tabs on the desk. Click a spine, disk, card or selector to switch. Hover over the stack to reveal **+** above it and start another session in this window. Hover or focus a label for its full terminal title and status. A switch and lamp on the VT100 and ADM-3A or a ▶ on the other desks marks the current tab. Look for ◆ for unread output, ! for a terminal bell, × for a failed launch and … for a starting shell. These signals come from the terminal. A bell can mean different things in different programs.

The top bar shows one session control with the count and, where space allows, the active title. The adjacent × closes the active tab when several are open. When space is tight or the keyboard is out of view, move to the top edge and hover over the count. Click to keep it open, or use **⇧⌘J**, the arrow keys and Enter. Escape returns to the shell. **+N more** opens the full list for this window. Turn off **Physical session stacks** in View options to keep just that list behind the count. The preference is local and shared machine pictures omit both stacks and titles.

**Session names** follow the terminal title. For a generic title like “Claude Code”, Afterlight uses the last part of the working directory when available. It uses the tab number to distinguish duplicates within a window. A shell can report directory changes with OSC 7. Otherwise the Mac app checks the login shell's directory when a generic app title appears, falling back to the starting folder. There is no background polling or reading of commands, scrollback or agent logs.

Double-click a label to switch to that session and rename it. To rename without switching, right-click a label or press **F2** while a label has focus. For the active session choose **Session → Rename session…** (**⇧⌘R** on Mac). The name stays with the tab through title changes. Choose **Use automatic** or save an empty name to reset it. Closing the tab forgets the name.

**All sessions…** in Session, or **⇧⌘K**, groups open tabs by window. The cabinet pictures are static. Search by machine, session name or terminal title, use the arrows and Enter to focus a tab, or choose **Plain list** for a compact view. A tab shows unread output and bells as text. Visiting the tab clears its unread and bell indicators. Focusing a session raises its existing window and does not move or restart its shell.

If installed on your PATH, type `codex` or `claude` just like any other command. Each CLI manages its own sign-in, model, tools and workspace approvals. Quitting the CLI returns to your prompt. There is no agent-specific launcher, API client or account in the app. A login shell reads your startup files and may set aliases, paths or environment variables.

* **⌘1** shows the desk and matching 3D keyboard. The keys travel as you type or hold them down with the pointer. Click Shift, Ctrl or Alt for the next key. Caps stays on until toggled. **⌘2** hides the keyboard and keeps the monitor in view. For passwords in front of others, hide the keys and mute their sounds or use Direct Text. Desk can reveal a press even when the shell suppresses text echo. **⌘3** enlarges the curved tube. **⌘4** shows just the display, with a flat surface, straight text, no bezel or reflections, and the active phosphor and picture effects. For a subtle look, try Clean in this view. **Direct text** (⌘0) bypasses CRT processing and also serves as the graphics fallback.
* The three period desks show period US key legends. Your Mac’s physical layout and shortcuts still work, including arrows on the compact Mac keyboard. The pictured Command key doubles as Ctrl. On the ADM-3A, arrows move H/J/K/L, Clear sends Ctrl+L, Repeat repeats the last clicked character and Here Is types `ADM-3A`. On the VT100, Set-Up opens Themes, No Scroll toggles between reviewing a page and returning to live output, and PF1–PF4 send F1–F4. Break sends Ctrl+C on both terminals. These are Afterlight bindings. Changing machines recalls the destination cabinet’s grid and keeps the running tabs.
* Each model has its own [recorded key sounds](../../lib/crt/cabinets/sounds/README.md) in Desk, Monitor, Close-up and Display. Direct Text stays silent. The speaker button mutes all CRT views. Set the level with the adjacent slider. The app remembers the setting locally. Program output, pasting text and holding a key for auto-repeat produce no additional clicks.
* **Auto** sizes the terminal and PTY together. Drag to select, use **⌘C** to copy, **⌘V** to paste and **Ctrl+C** to interrupt. Programs with mouse reporting can handle a drag themselves. A pasted newline can execute a command in programs without bracketed paste.
* When a shell exits, its tab and scrollback close immediately. The last tab closes its window. Exiting a program inside the shell returns you to the prompt. **End session** and closing a live window ask before hanging up the program. Save work first.

## Looking closely

Select **Macintosh 128K** and click the grid size (for example **80 × 24**) to open **Compare → Signal × Grid**. Choose **Museum** and **Auto**, then apply for the original one-bit 512 × 342 picture. Select **Paper** for the pale desktop or **White** for the inverse. The last machine and each machine’s signal and grid are remembered locally.

**⌘3** fits the tube. Pinch or use **⌘ + / −** to change the magnification continuously up to 16×. A mouse can use ⌘-wheel or the Zoom slider under ▾ beside the views. Pan with Option-drag, middle drag or Option-scroll. Ordinary two-finger scrolling works over the terminal and its margins. Mouse-aware applications and full-screen terminal programs keep their own wheel handling over the display. Press **⌘3** again to recenter. Zoom, panning and the rendering quality setting leave the text and PTY dimensions alone.

**Video signal** controls the number of source samples. **Grid** controls the number of cells. Everyday, Workstation and Double raise the linear density to 1.25×, 1.5× and 2×, rounded to whole samples. The original grid stays available independently. Fit window follows the window up to the selected signal’s suggested capacity. Custom accepts 320–2048 pixels in steps of eight and 200–1200 lines, or a terminal of 40–300 columns by 10–120 rows. A dense grid on a coarse signal can lose strokes. Changing the grid affects all tabs in this window. Direct text retains the chosen grid.

| Museum profile | Signal | Grid |
| --- | --- | --- |
| Macintosh 128K | 512 × 342 | 80 × 24 |
| VT100 | 800 × 240 | 80 × 24 |
| ADM-3A | 560 × 216 | 80 × 24 |
| IBM 5153 with CGA | 640 × 200 | 80 × 25 |
| Commodore 1702 with C64 | 320 × 200 | 40 × 25 |
| Terminal 74 | 800 × 264 | 80 × 24 |
| Aster 73 | 560 × 216 | 80 × 24 |

The [Mac screen](https://vintageapple.org/inside_o/pdf/Inside_Macintosh_Volume_I_1985.pdf#page=155) has 64 bytes per row. Its 80 × 24 layout is an Afterlight choice, with 16 pixels on each side and 15 at top and bottom. [DEC cell geometry](https://www.pcjs.org/machines/dec/vt100/debugger/) also supports a 9 × 10 wide mode with the [24-row Advanced Video Option](https://vt100.net/dec/ek-vt100-tm-002.pdf#page=36). The ADM-3A uses [7 × 9 cells](https://bitsavers.trailing-edge.com/pdf/learSiegler/ADM_3/DP3050683F_ADM_3A_3A%2B_Dumb_Terminal_Maintenance_Manual_Jun83.pdf#page=16). IBM and Commodore are examples of connected sources. EGA and VGA are hypothetical studies on this cabinet. The two invented desks and enhanced signals are visual interpretations.

The CPU assembles changed terminal rows from [character matrices](../../lib/crt/cabinets/fonts/README.md). Mac Museum uses a 21,888-byte bit plane before exposure. Inverse video and selection reverse the bit. Unsupported glyphs get local bitmap fallbacks. Colour machines retain terminal colours. Fractional cells use area coverage where the original matrix will not fit. Modern Unicode, styles and ANSI colours are approximations. The [optical reconstruction](optics.mjs) samples the native traces at each projected position. Spot width, mask pitch, off-axis falloff and the modest refocus on denser signals are estimates. The Mac has no physical RGB mask. Grille on monochrome is an optional creative effect. This is a working modern terminal, with no emulation of a computer's ROM, video timing or operating system.

Bloom follows the same active raster as the beam. On the IBM and other cabinets with a visible margin, the picture spans 90.6% of the glass on each axis. The blur includes a black border so that light fades into the margin. Grille pitch and reflections stay fixed to the glass.

### Terminal line graphics

Under **▾ beside the views → Connect lines and blocks**, choose how to render box drawing and block elements (U+2500–U+259F). With this on, Afterlight draws them directly into each cell on the selected machine’s signal grid. The Mac uses the full height including the leading. The beam, phosphor, bloom and glass still apply. Dense custom grids can merge strokes and round fractional blocks. This is a modern extension, enabled by default. Switch it off for the original system-font fallback. The preference is remembered locally and applies to Themes previews in this window. It does not change the PTY, selected text or Direct Text.

### Share a machine

In a CRT view, open **▾ beside the views → Share a machine**. **Copy picture** puts the monitor and its Night Shift skyline on your clipboard. **Save PNG…** saves the same picture with embedded settings. In the browser, use HTTPS or localhost and allow clipboard writes, or use Save PNG. The art is rendered separately at the cabinet’s native grid. No terminal pixels, scrollback, custom labels, directories, commands, session names or sound settings are included.

* **Paste in the terminal** to keep your usual terminal behavior. Afterlight also checks the image locally. A match offers **Apply settings** or **Keep current machine** without taking focus. In a mixed clipboard item, accompanying text still goes to the terminal. The running program controls how it handles images. Its own shortcuts such as Claude Code’s Ctrl+V stay available.
* **For import only**, drop a PNG or JPEG file onto the window, use **Open machine picture…**, or paste with a View options control focused. These paths send nothing to the shell. A dropped URL alone supplies no file.
* **Apply settings** changes the cabinet, colour, effect controls, animation preference, signal, grid policy, line graphics and CRT view. Review the size first. All tabs in this window can reflow. Fit window follows the receiving window. Camera pan and magnification start at the view’s default. Applying settings runs no command and creates no session.

The lit windows encode the appearance with error correction. Saved PNGs also contain a versioned [PNG iTXt](https://www.w3.org/TR/png-3/#11iTXt) record. Clipboard and other image conversions can discard that record. The [pixel reader](../../experiments/skyline/README.md) handles many resizes and JPEG conversions of the full monitor. Keep the original file for fidelity, especially when sharing through a service that crops images. Older machine PNGs need their metadata. Conflicting records are rejected. Limits are 16 MiB per file, 8 million pixels and 4 KiB per settings record.

## Themes

**Themes** or **⇧⌘P** opens one gallery. **Current** shows the picture on entry. **Machine default** previews the cabinet’s starting colour and optics at the current text size. Seven editable starters follow on a fresh install. Click a preview to inspect it. Try any of the five letter samples to change just its colour. **Colour** preserves terminal colours where the simulated hardware supports them.

**Apply** uses the selection in this window. **Cancel** or Escape leaves the terminal alone. **Save as…** creates a copy. To rename or change a saved theme, select it, adjust it if desired and press **Update…**. **Delete…** removes it from the shared library. Those explicit library changes persist even if you then cancel the preview. Active windows keep their own pictures. Previews never send keystrokes or resize shells.

**Include signal and text grid** is off for a new look. It starts checked if you picked a new size or edited a theme that already includes one. An unchecked theme keeps the current layout, including Fit window. A saved setup shows the grid on its card. It remembers Auto, Original, Fit window or a fixed size on its original cabinet. On another cabinet it uses the saved pixel and character counts, except that Fit window stays responsive. **Apply & resize** shows the target for all tabs in this window. Applications may then reflow.

Existing presets, per-colour custom mixes and bookmarks are imported locally on first use. Old colour-independent presets keep the current phosphor until updated. Existing full bookmarks retain their cabinet as well as their layout. The old stores remain available during migration.

### Previewing the terminal

All tiles and the enlarged preview use the terminal’s renderer. They start with an editable **Sample** each time.

To compare a Claude Code diff, for example, select a line in the terminal before opening Themes, then choose **Terminal**. This takes an in-memory snapshot of the active tab’s visible rows, including a scrolled view or alternate screen. The previews centre on the selection or a populated line. **Refresh** captures new output at the same pan and zoom. **Play previews** animates CRT effects only. Reduced Motion keeps them still.

Drag any preview to pan them all. Scroll or pinch over a preview to zoom around the pointer (in a long gallery, scrolling moves through saved themes), or use the slider or **⌘+** and **⌘−**. Click or drag in the small overview to jump to a different area. Its outline follows the enlarged preview. With the overview focused, arrow keys move one cell and Shift moves five. **Recenter** or **⌘0** restores the starting view. A click on a tile selects it and arrow keys move between tiles. **Original** switches the enlarged preview back to the starting settings.

Previewing sends no shell input and never scrolls or resizes the terminal. Each candidate renders the same captured cells at its own grid density. A smaller grid clips around the shared centre, preserving line breaks. After **Apply**, a program may redraw or reflow for its new size. Choosing **Sample** or closing Themes discards the snapshot. Saved themes store settings only.

### Edit theme

Select any card, then **Edit theme**. The two grids share a selection, preview source and magnification. **⇧⌘E** opens Discover directly. Click the toolbar’s grid size to jump straight to Compare.

* **Discover** keeps the current settings at the top left. The other three tiles in the first 2 × 2 square change one setting each. The next five change two, the next seven change three, and the outer nine change four. The small number on a tile counts actual changes. Hover or choose a tile to see the settings and values.
* Open **Vary** to choose individual parameters or whole groups. **Only** isolates a group. Phosphor checkboxes select the allowed alternatives for one colour setting. Video signal and terminal grid vary independently. Selecting just Video signal keeps the current columns and rows even when the original grid follows the signal. Fewer choices can mean fewer changes per tile or a smaller grid. A single allowed phosphor equal to the current one has no alternatives.
* **Range** sets the maximum step for each effect as a fraction of its full range, with a minimum of one slider tick. Changes can go up or down. The slider keeps the same random seed. Phosphors and signal or grid presets are discrete choices. Snow speed requires Snow, and Roll time requires Roll or Drift. Zoom out to inspect Wear and Vignette near the edges. Discover remembers the checklist and range on this Mac.
* **Explore from here** makes a favourite the new starting point. **Shuffle** keeps the starting point and redraws the alternatives. **Back** restores the previous set, its selection, filters and range, up to 32 steps within Discover. To keep a result, save it as a theme.
* **Compare** offers six common pairs and independent axis selectors. Columns run left to right and rows run downwards. **Refine** narrows continuous ranges around the selected tile. **Full range** opens them again.
* **Signal × Grid** puts video resolutions across the top and terminal grids down the side. The diagonal follows the signal. Other cells lock a fixed grid. The controls beside the preview offer machine-specific modes, Auto with the suggested dimensions, Original with the cabinet’s first grid, Fit window and custom sizes.

## Machine defaults

Selecting a cabinet chooses its [character shapes](../../lib/crt/cabinets/fonts/README.md) and recalls the last picture used on that machine. **Themes → Machine default → Apply** restores the starting colour and effect without changing the layout or the library.

| Cabinet | Text | Phosphor | Starting picture |
| --- | --- | --- | --- |
| Lear Siegler ADM-3A | Tall 5 × 7 | Green | Raster 66% |
| DEC VT100 | Original dot glyphs | Cool white | Bloom 28% |
| Macintosh 128K | Monaco 9 bitmap when available | Paper, dark on warm grey | Clean |
| IBM 5153 | 8 × 8 PC | RGB | Grille 32% |
| Commodore 1702 | C64 mixed case | RGB, lavender on blue | Raster 55% |
| Aster 73 | Rounded 5 × 7 | Amber | Afterglow 56% |
| Terminal 74 | Narrow PC | RGB | Clean |

The Macintosh’s lit rectangle stops short of the curved glass. **Paper** uses dark text on a light field. **White** gives you light text on a dark field. Both retain an unscanned border in Desk, Monitor and Close-up. **⌘4** still fills the available flat display. The [Macintosh rendering notes](../../lib/crt/cabinets/README.md#macintosh-glass-and-raster) explain the dimensions and the distinction between historical pixels and terminal resolution.

On the ADM-3A the contrast knob faces up above the right bracket. The separate 14-key pad appears on the left when the window is at least 1.49 times the stage width. The main keyboard and tube keep their scale. XMIT LINE sends Return. Narrow windows still accept physical keypad input.

## Rendering and load

Under **▾ beside the views → Rendering**, Auto follows the display’s pixel density and samples small cabinets and keyboards more finely. Fine supersamples the scene for smoother edges, especially on 1× displays. Economy limits the cabinet, beam and keyboard buffers to save power. Display keeps its flat pixel grid in Auto and Fine. Very large surfaces have [allocation limits](../../docs/experiments/21-terminal-tuning.md). The setting is remembered on this Mac.

The same menu shows the viewport in device pixels, the allocated output for the visible cabinet area and the approximate number of device pixels per scanline at the centre. Internal supersampling cannot add detail to the physical panel. CPU and CRT redraws are sampled only while the menu is open. CPU is expressed as a percentage of one core, includes Afterlight and its helpers, excludes shell programs and does not measure GPU time. A stationary picture should settle at zero redraws. For low power, start with Clean or switch Animate off.

The focused CRT uploads changed text rows even with animated effects. Other visible windows pause decorative motion and live previews. They combine bursts of terminal output into about eight CRT updates per second. Hidden windows stop CRT draws and refresh the full screen when revealed. Shells continue running and xterm continues processing their output throughout.

## Fine adjustments and bezel controls

**Fine adjustments** in either editor exposes the remaining picture parameters. Effect mix blends the ingredients with the clean tube. Range in Discover only changes how far alternatives can vary. Snow speed defaults to 8 Hz and supports a still texture at 0 Hz. Roll time controls how long a sweep takes. **Animate this theme** is saved with the look. Turning it off freezes timed effects and removes temporal trails. **Play previews** only affects the preview session. The system’s reduced-motion preference takes priority. **Test magnetic pulse** briefly disturbs the enlarged preview without changing the saved theme.

Scroll over Themes or use a bezel dial to step through the machine default and the same library. These shortcuts affect only colour and picture. They always preserve the cabinet and text grid. Click to advance, Shift-click to reverse, or drag. The ADM-3A contrast dial, VT100 nameplate and Macintosh badge area serve as selectors. On IBM 5153 the other knobs change effect strength and colour. On Aster 73 the four controls to the left of Tune toggle Raster, Snow, Roll and Drift.

[Effects, image comparisons and timing](../../docs/experiments/21-terminal-tuning.md) describe what the renderer simulates and how to repeat the checks.

## Local boundary

The host launches the system account’s login shell with a limited environment. It does not expose a server or route requests through the browser studio. The launched program runs with your normal user permissions and its own configuration. It can read files, contact services, save history and incur usage charges. The selected folder sets the starting directory, without restricting filesystem access. Afterlight does not record transcripts, handle passwords, automatically open hyperlinks or forward tools from a GUI client. Afterlight no longer copies provider keys or custom agent config paths from its parent. If you use these, configure them in your shell or CLI. See the [environment allowlist](host.cjs).

Electron uses a sandboxed, context-isolated renderer without Node integration. IPC is restricted to the application’s main frame; assets are explicitly listed, navigation and popups are denied, and permissions and downloads are blocked except for the explicit picture save dialog. Terminal output and titles are untrusted; links are not opened automatically. PTYs belong to their window, use bounded grids and output backpressure, and reject input after shutdown begins. Image imports check the encoded size and dimensions before decoding; ordinary image paste continues to reach the terminal. The packaged browser demo has its own restrictive content security policy and a simulated shell, not a local PTY.

These boundaries reduce exposure, but do not sandbox the login shell or its programs. A compromised renderer can still use the IPC operations intentionally exposed to it, including sending input to its own shell. Image decoding and terminal parsing depend on Chromium and xterm; keep dependencies current. The browser policy is a meta policy, so deployment headers are still needed for protections such as framing restrictions.

The phosphor view draws from xterm's character cells. When a GPU context fails, the same terminal continues in plain text. Some complex emoji, composition overlays and mouse gestures may differ from a native terminal. See [architecture and test notes](../../docs/architecture/002-local-terminal.md).

## Build and distribution

The Mac app contains Electron 45.8.1 (Chromium and Node), xterm.js 6.0.0, its WebGL 0.19.0 and Unicode 11 0.9.0 addons, node-pty 1.1.0 with its native helper, and the local CRT assets and recorded sounds. Recipients need a compatible macOS system with a login shell. The included Electron runtime specifies macOS 13 or later. This build was tested on Apple Silicon only. No external server, runtime installation, Python, Blender or sound downloads are needed at launch.

For a local install or update, use Bun, Node 22.12 or newer, ImageMagick 7 and the Apple Command Line Tools. From a trusted checkout run

```sh
cd apps/terminal
bun install --frozen-lockfile
bun run install:mac
```

This installs a standalone **~/Applications/Afterlight.app**. The build stages and signs the app on the destination volume, verifies it and uses macOS bundle replacement at the same path. Quit the installed app when your sessions are finished before updating. An update leaves preferences and named presets in place. No ZIP is created.

For development, use `bun run start` or double-click **Afterlight.command** after installing dependencies. Keep its Terminal window open. The first run may download Electron. To choose another starting folder, use `./Afterlight.command --workspace="$HOME/path/to/project"`. Invalid directories stop launch.

For a separate test build, run `bun run package:mac` in this directory. The [packaging script](package-mac.cjs) prints the app path under the repository’s ignored `.build/` directory. Only an explicit `bun run package:mac --zip` also creates an archive. It copies only explicitly listed runtime files, including third-party notices and sound credits. It removes Blender's embedded source paths from the PNG copies without re-encoding the pictures. It targets the build Mac's architecture and verifies the ad-hoc signature.

For public distribution, replace ad-hoc signing with a Developer ID signing workflow, enable the hardened runtime with suitable Electron entitlements, notarize with Apple and staple the ticket. Verify the downloaded build on a clean Mac. The local build has no notarization and Gatekeeper may block downloaded copies. See [Electron’s signing guide](https://www.electronjs.org/docs/latest/tutorial/code-signing). The local build makes no submission to Apple.

## Checks

`bun run test` exercises the font matrices, picture defaults, asset boundary, child environments and a real local PTY. The optional macOS desktop check uses Playwright, a temporary home and a login zsh. It also checks projected hit targets and simultaneous key travel in the active GPU program. It opens no agent sessions. Run `node test/desktop.mjs` with Playwright available, or set `PLAYWRIGHT_MODULE` to an absolute path to its `index.mjs`. Set `AFTERLIGHT_EXECUTABLE` to the absolute path of a built `Afterlight.app/Contents/MacOS/Afterlight` to run the same checks against a packaged copy. Run `node test/sharing-web.mjs <web-build-directory>` with the same Playwright setup to test the packaged demo under a URL prefix. Both checks use a substitute clipboard writer. The application itself has no Playwright dependency.

Run `node test/stacks.mjs` to exercise all seven desks with 1, 4 and 12 local shells, narrow windows, each alternate view, input focus and PTY resize counts. Set `STACK_SHOTS` to an existing directory to capture the four-tab scenes. Add `--retina` for two device pixels per CSS pixel. Run `node test/sessions.mjs` for the cross-window picker.

Run `node test/desktop.mjs --picture --variations` for the seven-cabinet, five-phosphor GPU matrix (385 combinations), real terminal row edits, knob operation, zoom, panning, live tile comparisons and theme recall. Add `--retina` for a simulated 2× display or `--benchmark` for app CPU time, JavaScript submission and WebGL timer queries. These are local diagnostics. The GPU measurements are unavailable on systems without the timer extension. Development tests hide the window and mute sound.

The picture checks also measure bloom alignment on the final 960 × 720 image. They subtract a render with bloom off in linear light and compare the centre of the added glow with the centre of an isolated patch. The tolerance is one output pixel. The checks run with the normal sampler and again with hardware float filtering disabled.

## Browser demo

[Try Afterlight in a browser](https://joonaspihlajamaa.com/share/afterlight/). It runs the same terminal UI, cabinet renderer, keyboards, and theme controls. The browser host interprets `help`, `ls`, `cd`, `cat`, `pwd`, `clear`, and `exit` against sample files in memory. The last exit leaves a **Start new session** button in the browser. Press Tab to complete commands and paths. It never starts a process or reads your filesystem. Each cabinet is loaded when selected. The browser uses an [original bitmap fallback](../../lib/crt/cabinets/fonts/README.md) at the Macintosh’s native character pitch.

Build the static site from this directory.

```sh
bun install --ignore-scripts --frozen-lockfile
bun run build:web
```

The command prints the static site directory under `.build/`. Serve that directory over HTTP (for example with `python3 -m http.server 8770 --directory <printed-path>`). The build uses the same renderer asset list as the desktop package and works under a URL prefix ending in a slash.
