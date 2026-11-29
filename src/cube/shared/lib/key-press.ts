import { useEffect } from 'react';

/**
 * Calls `onPress` on each fresh press of the key at `code`, by physical
 * position, a held key's repeats and Ctrl and ⌘ chords aside. `onPress` is
 * an effect dependency, so a caller keeps it stable.
 */
export function useKeyPress(code: string, onPress: () => void): void {
  useEffect(() => {
    const pressed = ({ code: at, repeat, ctrlKey, metaKey }: KeyboardEvent) => {
      if (at !== code || repeat || ctrlKey || metaKey) return;
      onPress();
    };
    globalThis.addEventListener('keydown', pressed);
    return () => {
      globalThis.removeEventListener('keydown', pressed);
    };
  }, [code, onPress]);
}
