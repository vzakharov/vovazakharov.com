/** What Escape closes by itself: a dialog, which holds focus while it is open. */
const WINDOWS = 'dialog, [role="dialog"]';

/**
 * Calls `then` at each press of Escape but one that closes a dialog; the
 * answer stops that. A dialog hears the key first and may be closed by now, so
 * it is told by where the key was pressed, not by whether one is open.
 */
export function onEscape(then: () => void): () => void {
  const pressed = ({ key, repeat, target }: KeyboardEvent): void => {
    if (key !== 'Escape' || repeat) return;
    if (target instanceof Element && target.closest(WINDOWS) !== null) return;
    then();
  };
  globalThis.addEventListener('keydown', pressed);
  return () => {
    globalThis.removeEventListener('keydown', pressed);
  };
}
