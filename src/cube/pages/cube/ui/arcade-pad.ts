import type { CanDispose } from '@/kernel/shared/typings';

import { type Gamepadded, heldOf, PAD_KEYS, padOf } from '../lib/pad';

/** What a stick and a button on screen are told to. */
export type Holding = {
  /** Holds `bits`, `PAD`'s, for them, until told others. */
  hold: (bits: number) => void;
};

export type Pad = CanDispose &
  Holding & {
    /** What is held on the stick and the button now, as `PAD`'s bits. */
    read: () => number;
  };

/** The gamepads there are, none in a browser that knows of none. */
const gamepads = (): ReadonlyArray<Gamepadded | null> =>
  'getGamepads' in navigator ? navigator.getGamepads() : [];

/**
 * The keys, or a gamepad, as a machine's stick and button, for as long as
 * somebody plays; `leave` hears Escape, the pointer freed by it, or E. Escape
 * is the machine's alone then: nothing else on the page hears it.
 */
export function bindPad(leave: () => void): Pad {
  const keys = new Set<string>();
  let onScreen = 0;
  const wasLocked = document.pointerLockElement !== null;

  const onKey = (event: KeyboardEvent): void => {
    const { code, type, repeat } = event;
    if (type === 'keyup') {
      keys.delete(code);
      return;
    }
    if (code === 'Escape') event.stopImmediatePropagation();
    if ((code === 'Escape' || code === 'KeyE') && !repeat) leave();
    if (!(code in PAD_KEYS)) return;
    event.preventDefault();
    keys.add(code);
  };
  const onLock = (): void => {
    // The browser keeps the Escape that frees the pointer to itself.
    if (wasLocked && document.pointerLockElement === null) leave();
  };
  const onBlur = (): void => {
    keys.clear();
  };
  globalThis.addEventListener('keydown', onKey, true);
  globalThis.addEventListener('keyup', onKey, true);
  globalThis.addEventListener('blur', onBlur);
  document.addEventListener('pointerlockchange', onLock);

  return {
    read: () => {
      let bits = heldOf(keys) | onScreen;
      for (const pad of gamepads()) bits |= pad === null ? 0 : padOf(pad);
      return bits;
    },
    hold: (bits) => {
      onScreen = bits;
    },
    dispose: () => {
      globalThis.removeEventListener('keydown', onKey, true);
      globalThis.removeEventListener('keyup', onKey, true);
      globalThis.removeEventListener('blur', onBlur);
      document.removeEventListener('pointerlockchange', onLock);
    },
  };
}
