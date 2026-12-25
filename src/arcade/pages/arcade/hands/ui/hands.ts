import type { CanDispose } from '@/kernel/shared/typings';

import { PAD } from '@/arcade/entities/game';

import { keyed, pushed } from '../lib/panel';

/** The parts of a machine's panel that can be held, by their `data-hold`. */
export type Hold = 'stick' | 'button';

/** Whoever's hands are on the page. */
export type Hands = CanDispose & {
  /** What is held now, by keys and on the panel, as `PAD`'s bits. */
  held: () => number;
  /** What the keys hold of it. */
  keys: () => number;
};

type HandsOn = {
  /** Whether a game is on, and every key is its own. */
  isPlaying: () => boolean;
  /** Escape was pressed. */
  onEscape: () => void;
};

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

/** All that is held at once. */
function all(holds: ReadonlyMap<unknown, number>): number {
  let held = 0;
  for (const bits of holds.values()) held |= bits;
  return held;
}

/** Hears the keys, and the stick and the button of whichever machine in `hall` is touched. */
export function handsOn(
  hall: HTMLElement,
  { isPlaying, onEscape }: HandsOn,
): Hands {
  const listening = new AbortController();
  const { signal } = listening;
  const keys = new Map<string, number>();
  /** What each finger holds. */
  const fingers = new Map<number, number>();

  globalThis.addEventListener(
    'keydown',
    (event) => {
      const { code, target, ctrlKey, metaKey, altKey } = event;
      if (code === 'Escape') onEscape();
      const bit = keyed(code);
      if (bit === undefined || ctrlKey || metaKey || altKey) return;
      if (!isPlaying() && isTaken(target, bit)) return;
      event.preventDefault();
      keys.set(code, bit);
    },
    { signal },
  );
  globalThis.addEventListener(
    'keyup',
    ({ code }) => {
      keys.delete(code);
    },
    { signal },
  );
  globalThis.addEventListener(
    'blur',
    () => {
      keys.clear();
      fingers.clear();
    },
    { signal },
  );

  const lean = (stick: HTMLElement, event: PointerEvent): void => {
    const { left, top, width, height } = stick.getBoundingClientRect();
    const across = Math.max(width, height);
    fingers.set(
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
      else fingers.set(event.pointerId, PAD.button);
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
        fingers.delete(pointerId);
      },
      { signal },
    );
  }

  return {
    held: () => all(keys) | all(fingers),
    keys: () => all(keys),
    dispose: () => {
      listening.abort();
    },
  };
}
