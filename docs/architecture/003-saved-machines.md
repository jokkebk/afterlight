# Saved machines and session navigation

Design proposal, 29 December 2026. Portable picture settings and PNG exchange are implemented. The named machine library, session picker and physical controls below are proposals.

## One machine per window, one live session per tab

A **saved machine** is a named starting configuration. Its portable part is the versioned [machine record](../../apps/terminal/machine.mjs) already used for PNGs. A local record adds an opaque ID, user label, colour and optional starting directory. Store the directory on the desktop host. Snapshot the appearance by value so changing another theme never silently changes a saved machine. Permit two instances of a preset. Distinguish them by a window label, then a short ordinal if needed.

A **live machine** is an existing window. Its tabs share cabinet, view and grid. Selecting another machine’s session raises its window and activates the tab. It never takes the PTY away from its owner or resizes it to fit a different machine. Opening a saved machine creates a new shell. Use separate verbs for **Focus**, **New tab** and **Open new window**. A saved machine does not restore processes, replay input or reopen agent accounts.

Example flow: save a Commodore as Playroom, start two tabs, create a VT100 named Server and start a third. Click Server / Logs from Playroom. The existing VT100 comes forward and Logs has its previous scroll position. Open another Playroom from the library. It has a new shell at the correct size. Save no other tabs implicitly.

## Proposed sequence

1. **Save and launch.** Reuse the PNG settings normalizer with one local store. Keep the existing theme gallery for changing appearance in place. Add Save machine as… and Open saved machine… in Session. Pass the startup record in the existing desktop info response. Resolve layout and Fit window before the first PTY start. Currently the first tab may start at 80 × 24 and resize after the cabinet loads. Choose the grid before opening xterm, and guard against overwriting defaults while applying a saved machine. If a folder is missing, offer to choose a replacement or cancel. Test a 40-column login shell, a fitted window, duplicate names, missing directories, deleted themes and no implicit commands.
2. **All Sessions.** Use the existing main-process contexts and sessions maps in [main.cjs](../../apps/terminal/main.cjs). Give each live window a nonpersistent ID. Use (window ID, tab key) for selection and the existing serial for stale session events. Keep per-tab display metadata in the owning window. Emit changes on rename, active tab change, unread transition, explicit attention, exit and removal. Publish a compact list on open and subscribe to changes only as needed. Check current ownership before focus. Handle a closed window, restarted shell and minimized window. No polling, duplicated buffers or new PTY service.
3. **Local shelf.** Use exactly the same tab actions and indicators as All Sessions. Try the Commodore first. Build the first pass with static assets and ordinary accessible buttons inside a measured free rectangle above the keyboard. Hide the shelf if there is no room. Account for the ADM keypad, zoom, controls and resizing. Never resize the grid or steal terminal scrolling, selection or keyboard input. Validate on a laptop and external display with 1, 4 and 12 sessions. Add model-specific art only if the shelf earns its space.
4. **Richer status only as needed.** First use the existing xterm bell, shell exit and unseen output transitions. Require an explicit integration to say Approval requested. Keep optional integration local. Avoid polling or searching shell content for phrases. Verify a busy log cannot clear or crowd out a pending request and an exited agent inside a live login shell does not appear as a closed tab.

Design alternatives can proceed alongside performance testing. Implement in the order above. Each step is useful on its own.

## Three presentations

| Choice | Use | Cost |
| --- | --- | --- |
| Grouped switcher | One transient searchable list in every view. Group by window with machine silhouette, accent and counts. Keep user label and current terminal title separate. | Quickest for many sessions. Requires opening the list to see other desks. |
| Desk objects plus switcher | Local cassette spines on the Commodore, a host line selector on the VT100, a disk box on the Mac. Pull the active item forward. Keep All Sessions accessible. | Best everyday fit when the sides are free. Requires a usable narrow fallback. |
| Machine overview | One card per window with its tabs. Use a static machine picture or one on-demand preview. | Useful for identifying a machine visually. At larger counts users still need the list. Defer continuous previews. |

**Recommendation.** Build the grouped switcher and add desk objects as an optional view. Try two to six exposed slots, a stable order and a final “+N more” handle. On keyboard navigation let arrows move the highlight and Enter focus the session. Escape returns without a focus change. Ctrl+Tab stays within one machine. Offer a single jump to the next alert across all windows. The drawings are design interpretations of accessories.

Borrow the attention shortcut from [cmux](https://github.com/manaflow-ai/cmux#why-cmux), separate browsing from attaching as in [Claude Squad](https://github.com/smtg-ai/claude-squad#menu), and recognize the difference between explicit hook signals and inferred status documented by [Agent Deck](https://github.com/asheshgoplani/agent-deck#supported-harnesses).

**What should a cassette tell you?** Print the stable name on its label. Let a narrow strip show program and event, with a second detail on focus such as last output time. A physical offset indicates selection, a blue notch marks unread output, an amber flag persists for an explicit bell or request, and a dim label with exit status indicates an ended shell. Keep text equivalents. Only a deliberate visit acknowledges unread output. A visit never answers an approval prompt. An optional row of ticks can count output bursts, updated on events. Never equate activity or silence with progress, completion or a request for input.

## What to leave alone

* Live rendering reuses one scratch cell and honors row ranges. Theme previews copy visible cells for isolation. Both already share Frame.cell. Combining the two into a general screen model would complicate these paths. Keep them separate. Move the private cursor query into one helper when changing cursor behavior.
* The existing maps already own window and tab lifetimes. Add a plain settings record and a list projection. Defer a workspace controller, global PTY broker, process restoration and split panes. There is no need to change the Electron boundary to manage CLI-specific accounts.
* Arcade can try CabinetRenderer.finish({}, processedTexture) followed by draw with its current external GPU. The texture must already have surface effects, live in the same context and remain valid through draw. Compare its 960 × 720 output, 4 × 3 means, tint and disposal against the current path before changing the library. Keep this independent of session work. A second public linear-light API is premature.
* A later web-link format can use the same validated machine record as PNG. Keep directories, names, sessions, shell commands and arbitrary URLs outside the format. Plain PNG metadata survives exact file transfers. For services that re-encode images, a companion link or visible opt-in code is easier to recover than hidden pixel bits.

## Media and zoom study, 29 December 2026

Joonas prefers the machine previews and wants the storage objects to reflect each cabinet, with crisp labels at roughly two terminal lines per item. The overview can borrow the material, colours and edge details while keeping labels horizontal and states aligned. Keep an untextured list with the same ordering for long names, narrow widths and fast keyboard navigation. The desk view can use physical perspective. Offer the same actions, selection, unread and explicit attention state everywhere.

### Starting points for the seven designs

These are proposed props. Research the physical object, actual dimensions, typical placement and reference photographs again before making each asset. The monitors and terminals do not all own a storage device.

| Desk | Candidate | Reference and interpretation |
| --- | --- | --- |
| Commodore 1702 with C64 | Short cassette cases with paper spine labels and side stripes. Pull out the active case slightly. | [Commodore 1530 Datasette](https://www.computinghistory.org.uk/det/37102/Commodore%201530%20Datasette/) |
| Macintosh 128K | Indexed box of rigid 3½-inch disks. Raise the selected disk to expose its metal shutter. | [Apple's 1984 guide](https://s3data.computerhistory.org/brochures/apple.macintosh.1984.102646178.pdf#page=12) |
| IBM 5153 with PC | Soft 5¼-inch disks in paper sleeves with projecting write-on tabs. | [IBM disk history](https://www.ibm.com/history/floppy-disk) |
| DEC VT100 | Ivory line selector with recessed keys and named host strips. Depress the active key. | Invented accessory borrowing the [VT100 keyboard indicators](https://vt100.net/dec/ek-vt100-tm-002.pdf#page=23). |
| Lear Siegler ADM-3A | Low bank of mechanical switches with engraved legends and small numbered flags. | Interpret the [front panel switches](https://bitsavers.trailing-edge.com/www.computer.museum.uq.edu.au/pdf/DP-104%20ADM-3A%20Operators%20Manual.pdf#page=31). Avoid the keypad and dial. |
| Aster 73 | Buff punched job cards in a bent-metal index tray with an amber position marker. | Original design for the fictional desk. |
| Terminal 74 | A charcoal rack of removable program cartridges, with colour keys matching the desk. | Original design for the fictional desk. |

### Fitting the desk

Measure after cabinet projection and keyboard placement. Use each camera's [geometry](../../lib/crt/cabinets/model.mjs), silhouette, feet, control hit zones and desk plane to position the stack. Match perspective and contact shadows with the monitor. Render label text at device resolution, outside the CRT effects. Measure the longest displayed label, keep one short line and use progressive detail on focus. Let two to six exposed objects fit before offering an overflow action. Keep the cabinet size and PTY geometry independent of the stack.

When the free rectangle disappears or a zoom omits the keyboard or monitor, collapse to a small edge handle showing count and attention. Prefer existing chrome or a gutter away from terminal content. Hover or keyboard focus reveals a temporary shelf, click or tap pins it, and Escape or selection dismisses it. Keep the route from handle to shelf open, provide a short departure grace period, and never require exact hover timing. Suppress hover while dragging, selecting, scrolling or reporting terminal mouse input. Never steal shell focus on pointer entry. Support a keyboard action from every view and a plain list even when the artwork is off.

Check every cabinet with 1, 4 and 12 sessions, long labels, full desk, tube, focus, direct text, split-screen sizes, display scaling and live resizing. A show/hide cycle must issue zero PTY resizes. Require visible focus, status text independent of colour, stable hit targets, and direct access to every obscured control. The conversation mock uses illustrative CSS breakpoints. Production should use measured fit and a small margin between the hide and show thresholds.

## Physical stacks, 30 December 2026

The first Canvas drawings assigned paper labels to screen rectangles. A lower cassette lid could overlap its neighbour and a single disk silhouette appeared to carry multiple titles. The [replacement models](../../experiments/cabinet-lab/accessories.py) use the cabinet lab's Blender materials, cameras and lighting. Each count has a complete Cycles render with its own shadows and visibility. The [stack](../../apps/terminal/stack.mjs) positions native buttons over the projected slips and switches. It loads the plate for the current model and visible count. Changing a title, selection or bell requires no bake or extra rendering loop. The labels stay local and out of shared machine images.

The [109 × 70 × 17 mm library case](https://walvisproducts.com/retro-travel/audio-cassette-case-clear/) informed the Commodore spine and clear lid. Each IBM envelope holds one [133 mm flexible disk](https://moca.ncl.ac.uk/floppys/201041.htm). The Macintosh sorter has a groove for each [rigid disk](https://retro.timb.us/Documents/Hardware/Upgrading%20and%20Repairing%20PCs%20%283rd%20Edition%29.pdf#page=597). The VT100 and ADM selectors are invented desk accessories inspired by the [keyboard indicators](https://vt100.net/dec/ek-vt100-tm-002.pdf#page=23) and [line configuration switches](https://www.bitsavers.org/pdf/learSiegler/ADM_3/DP3050683F_ADM_3A_3A%2B_Dumb_Terminal_Maintenance_Manual_Jun83.pdf#page=24). Aster's tray holds independently tilted sheets based on the [IBM card](https://ibmhursleymuseum.info/docs/punch_cards_trifold.pdf#page=1). Terminal 74 uses an original cartridge rack. Sizes, markings and exposed label areas are illustrative.

The Macintosh and IBM use stepped open files. The shutter of a Macintosh disk faces into its slot. The written edge projects above the next disk and ties each label to a separate jacket. The angled box in Joonas's reference photograph inspired the slot dividers. The stepped construction exposes more labels from a low frontal viewpoint. The rendering is fixed to a representative position on each desk. As with the monitor, resizing scales that view. No parallax or dynamic light from the screen is applied to the accessories.

The ADM uses the left gap above the separate keypad. All other stacks sit on the right. The desk can move a little into an unused gutter while retaining keyboard clearance. Layout uses the largest plate to keep the monitor stable when sessions open. A seven-pixel margin between hiding and showing prevents flicker near the cutoff. Up to six labels fit before overflow, including the selected session. The toolbar has one fixed-width picker, and the stack itself exposes a new-session button on hover or focus. Cross-window search remains separate.

The revised ADM base borrows the keypad's tapered lower shell and light upper lip. The DEC's 15.6 mm paper inserts allow a second line when the projected height permits it. The Aster uses [80-column punch dimensions](https://ronutz.com/en/learn/punched-cards-from-the-jacquard-loom-to-the-80-column-card/) of about 1.4 × 3.18 mm at a 6.35 mm row pitch. The decorative punching occupies six rows to leave room for the label.

The [name rules](../../apps/terminal/session-names.mjs) operate on display hints and the in-memory tab record. A manual name belongs to the tab, so restarting the PTY discards stale hints but keeps the override. OSC 7 supplies a display leaf only. On macOS a generic app title without OSC 7 can trigger a rate-limited lookup of the owning shell's working directory. Only the directory name comes back to the renderer. The host chooses the executable, arguments and PID, and discards results from retired shells. Sharing a machine never serializes a label or hint.
