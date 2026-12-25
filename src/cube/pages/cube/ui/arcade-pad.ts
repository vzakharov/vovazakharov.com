import type { CanDispose } from '@/kernel/shared/typings';

import { gripOf, heldByGamepads, keyed } from '@/arcade/features/panel';

/** What a stick and a button on screen are told to. */
export type Holding = {
  /** Holds `bits`, `PAD`'s, for them, until told others. */
  hold: (bits: number) => void;
};

export type Pad = CanDispose &
  Holding & {
    /** What is held on the stick and the button now, and was tapped since the last look, as `PAD`'s bits. */
    read: () => number;
  };

/** The holder of the stick and the button on screen, beside the keys by their codes. */
const THUMBS = 'screen';

/**
 * The keys, or a gamepad, as a machine's stick and button, for as long as
 * somebody plays; `leave` hears Escape, the pointer freed by it, or E. Escape
 * is the machine's alone then: nothing else on the page hears it.
 */
export function bindPad(leave: () => void): Pad {
  const grip = gripOf<string>();
  const wasLocked = document.pointerLockElement !== null;

  const onKey = (event: KeyboardEvent): void => {
    const { code, type, repeat } = event;
    if (type === 'keyup') {
      grip.letGo(code);
      return;
    }
    if (code === 'Escape') event.stopImmediatePropagation();
    if ((code === 'Escape' || code === 'KeyE') && !repeat) leave();
    const bits = keyed(code);
    if (bits === undefined) return;
    event.preventDefault();
    grip.take(code, bits);
  };
  const onLock = (): void => {
    // The browser keeps the Escape that frees the pointer to itself.
    if (wasLocked && document.pointerLockElement === null) leave();
  };
  const onBlur = (): void => {
    grip.dropAll();
  };
  globalThis.addEventListener('keydown', onKey, true);
  globalThis.addEventListener('keyup', onKey, true);
  globalThis.addEventListener('blur', onBlur);
  document.addEventListener('pointerlockchange', onLock);

  return {
    read: () => grip.look() | heldByGamepads(),
    hold: (bits) => {
      if (bits === 0) grip.letGo(THUMBS);
      else grip.take(THUMBS, bits);
    },
    dispose: () => {
      globalThis.removeEventListener('keydown', onKey, true);
      globalThis.removeEventListener('keyup', onKey, true);
      globalThis.removeEventListener('blur', onBlur);
      document.removeEventListener('pointerlockchange', onLock);
    },
  };
}
