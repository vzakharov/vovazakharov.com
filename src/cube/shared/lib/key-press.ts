import { useEffect } from 'react';

/**
 * Calls `onPress` on each fresh press of the key at `code`, by physical
 * position, a held key's repeats and Ctrl and ⌘ chords aside. The key is the
 * page's, so the browser's own use of it — Firefox's quick find on `/` — is
 * cancelled. `onPress` is an effect dependency, so a caller keeps it stable.
 */
export function useKeyPress(code: string, onPress: () => void): void {
  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      const { code: at, repeat, ctrlKey, metaKey } = event;
      if (at !== code || ctrlKey || metaKey) return;
      event.preventDefault();
      if (!repeat) onPress();
    };
    globalThis.addEventListener('keydown', pressed);
    return () => {
      globalThis.removeEventListener('keydown', pressed);
    };
  }, [code, onPress]);
}
