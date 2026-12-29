// xterm 6.0.0 has no public DECTCEM query. Preserve the visible fallback
// if the private flag moves; replace this when xterm exposes a public API.
export const cursorVisible=term=>!term._core?.coreService?.isCursorHidden;
