import type { CanDispose } from '@/kernel/shared/typings';

import { PAD } from '@/arcade/entities/game';
import { gripOf, heldByGamepads, keyed } from '@/arcade/features/panel';

import { pushed } from '../lib/panel';

/** The parts of a machine's panel that can be held, by their `data-hold`. */
export type Hold = 'stick' | 'button';

/** Whoever's hands are on the page. */
export type Hands = CanDispose & {
  /** What is held, as `PAD`'s bits: by whatever holds anything, and by `keys` and gamepads alone, which walk too. */
  look: () => { all: number; keys: number };
};

type HandsOn = {
  /** Whether a game is on, and every key is its own. */
  isPlaying: () => boolean;
  onEscape: () => void;
};

/** Whether a key is pressed in a window over the hall. */
const isAbove = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('[role="dialog"]') !== null;

/** What takes a key for itself: somebody typing, or a control the keyboard has walked to. */
function isTaken(target: EventTarget | null, bit: number): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('input, textarea') !== null) return true;
  return (
    bit === PAD.button &&
    target.matches(':focus-visible') &&
    target.closest('button, a, summary') !== null &&
    target.closest('[data-hold]') === null
  );
}

const holdOf = ({ target }: Event): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>('[data-hold]') : null;

/** Hears the keys, and the stick and the button of whichever machine in `hall` is touched. */
export function handsOn(
  hall: HTMLElement,
  { isPlaying, onEscape }: HandsOn,
): Hands {
  const listening = new AbortController();
  const { signal } = listening;
  const keys = gripOf<string>();
  const fingers = gripOf<number>();

  globalThis.addEventListener(
    'keydown',
    (event) => {
      const { code, target, ctrlKey, metaKey, altKey } = event;
      if (isAbove(target)) return;
      if (code === 'Escape') onEscape();
      const bit = keyed(code);
      if (bit === undefined || ctrlKey || metaKey || altKey) return;
      if (!isPlaying() && isTaken(target, bit)) return;
      event.preventDefault();
      keys.take(code, bit);
    },
    { signal },
  );
  globalThis.addEventListener(
    'keyup',
    ({ code }) => {
      keys.letGo(code);
    },
    { signal },
  );
  globalThis.addEventListener(
    'blur',
    () => {
      keys.dropAll();
      fingers.dropAll();
    },
    { signal },
  );

  const lean = (stick: HTMLElement, event: PointerEvent): void => {
    const { left, top, width, height } = stick.getBoundingClientRect();
    const across = Math.max(width, height);
    fingers.take(
      event.pointerId,
      pushed(
        (event.clientX - left - width / 2) / across,
        (event.clientY - top - height / 2) / across,
      ),
    );
  };
  hall.addEventListener(
    'pointerdown',
    (event) => {
      const part = holdOf(event);
      if (part === null) return;
      part.setPointerCapture(event.pointerId);
      if (part.dataset['hold'] === 'stick') lean(part, event);
      else fingers.take(event.pointerId, PAD.button);
    },
    { signal },
  );
  hall.addEventListener(
    'pointermove',
    (event) => {
      const part = holdOf(event);
      const isLeaning =
        part?.dataset['hold'] === 'stick' && fingers.has(event.pointerId);
      if (isLeaning) lean(part, event);
    },
    { signal },
  );
  for (const ending of ['pointerup', 'pointercancel'] as const) {
    hall.addEventListener(
      ending,
      ({ pointerId }) => {
        fingers.letGo(pointerId);
      },
      { signal },
    );
  }

  return {
    look: () => {
      const byKeys = keys.look() | heldByGamepads();
      return { all: byKeys | fingers.look(), keys: byKeys };
    },
    dispose: () => {
      listening.abort();
    },
  };
}
