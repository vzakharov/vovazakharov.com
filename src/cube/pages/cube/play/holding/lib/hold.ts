import type { DOMAttributes } from 'react';

import { isTextField } from '@/cube/features/player';

/** What hears of a key, or of anything else, being held. */
export type HandlesHold = { onDown: () => void; onUp: () => void };

/**
 * Tells of the key at `code`, by physical position, going down and coming up
 * again, wherever on the page it is pressed but in a text field or with Ctrl or
 * ⌘ — a page that loses the keyboard meanwhile counts it as up. Answers with
 * the way to stop, which lets the key go as well.
 */
export function bindHold(
  code: string,
  { onDown, onUp }: HandlesHold,
): () => void {
  let isDown = false;
  const release = (): void => {
    if (!isDown) return;
    isDown = false;
    onUp();
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    const { code: at, repeat, ctrlKey, metaKey, target } = event;
    if (at !== code || repeat || ctrlKey || metaKey || isTextField(target)) {
      return;
    }
    isDown = true;
    onDown();
  };
  const onKeyUp = ({ code: at }: KeyboardEvent): void => {
    if (at === code) release();
  };
  globalThis.addEventListener('keydown', onKeyDown);
  globalThis.addEventListener('keyup', onKeyUp);
  globalThis.addEventListener('blur', release);
  return () => {
    globalThis.removeEventListener('keydown', onKeyDown);
    globalThis.removeEventListener('keyup', onKeyUp);
    globalThis.removeEventListener('blur', release);
    release();
  };
}

/** Tells of a button held by a finger or a mouse, wherever that slides meanwhile. */
export const heldBy = ({
  onDown,
  onUp,
}: HandlesHold): DOMAttributes<HTMLElement> => ({
  onPointerDown: ({ currentTarget, pointerId }) => {
    currentTarget.setPointerCapture(pointerId);
    onDown();
  },
  onLostPointerCapture: onUp,
  onContextMenu: (event) => {
    // What a long press asks for on a phone.
    event.preventDefault();
  },
});

/** How long a press lasts to be a hold and no tap, in milliseconds. */
const HOLD_MS = 600;

/** Tells a tap, as it ends, from a hold, as soon as it has lasted for one. */
export function tapOrHold(onTap: () => void, onHold: () => void): HandlesHold {
  let holding: ReturnType<typeof setTimeout> | null = null;
  return {
    onDown: () => {
      holding = setTimeout(() => {
        holding = null;
        onHold();
      }, HOLD_MS);
    },
    onUp: () => {
      if (holding === null) return;
      clearTimeout(holding);
      holding = null;
      onTap();
    },
  };
}
