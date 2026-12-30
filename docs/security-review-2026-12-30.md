# Terminal hardening and session naming review

Reviewed 30 December 2026 against preview `b0d9679`. The hardening commit
`260cec4` is already a parent of merge `af24d6f`; the named-session preview
retains its changes without a second application. The review covered those
changes and their interaction with session titles, folder hints and the
cross-window picker. No additional blocking issue was identified in that
scope; this is not a comprehensive security audit.

OSC titles and locations are bounded display hints. They are not used to
launch programs or open paths, and picker labels are rendered as text. The
folder fallback looks up only the owning PTY process, bounds and rate-limits
the lookup, and checks that the process is still current. The main process
checks the calling frame and session ownership. A stale serial cannot request
a folder lookup or focus a restarted session. The renderer remains capable of
using its exposed IPC, including sending input to its own shell.

The browser package uses a meta content security policy. A functional browser
test verifies that inline scripts are blocked while the application and image
sharing still work. Meta policies cannot provide framing restrictions; set
appropriate response headers when deploying. The shell itself runs with the
user's permissions. Image decoding and terminal parsing still rely on the
underlying Chromium and xterm dependencies. Image paste tests use a substitute
clipboard writer, not a live Claude Code session.

Validation: 47 unit and PTY tests; Electron desktop and cross-window session
tests; browser sharing, image import, naming and policy tests; and the seven
cabinet session-stack test. These tests use temporary profiles and local test
shells. No installation or publication was performed.
