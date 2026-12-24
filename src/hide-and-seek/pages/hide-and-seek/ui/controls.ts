/** The keyboard, the mouse and the finger that a round is played with. */
import type { CanDispose } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import type { Eastward } from '@/cube/entities/world';

import type { Ways } from '@/hide-and-seek/widgets/round';

const KEYS: Readonly<Record<string, Eastward>> = {
  ArrowUp: { east: 0, south: -1 },
  KeyW: { east: 0, south: -1 },
  ArrowDown: { east: 0, south: 1 },
  KeyS: { east: 0, south: 1 },
  ArrowLeft: { east: -1, south: 0 },
  KeyA: { east: -1, south: 0 },
  ArrowRight: { east: 1, south: 0 },
  KeyD: { east: 1, south: 0 },
};

/** Pixels from the player within which a finger held has them stand. */
const STANDS = 12;

/** What the player asks for by hand: where to go and to look, as angles, and whether to run. `isIdle`, nothing is held. */
export type Held = Ways & { isFast: boolean; isIdle: boolean };

export type Controls = CanDispose & { read: () => Held };

/** Strikes a match, where there is one and none burns. */
export type Striking = { strike: () => void };

/** What a press does besides. */
type Presses = Striking & {
  /** Enter. */
  again: () => void;
  /** The wheel, `by` being how many times more is to be seen. */
  zoom: (by: number) => void;
};

/** Whether a key pressed on `target` is that control's own. */
const isTaken = (target: EventTarget | null): boolean =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement ||
  target instanceof HTMLButtonElement;

const angleOf = ({ x, y }: Point): number => Math.atan2(y, x);

/** Listens to the keys, and to the mouse and the finger on `map`, whose middle the player stands in. */
export function controlsOf(
  map: HTMLCanvasElement,
  { strike, again, zoom }: Presses,
): Controls {
  const held = new Set<string>();
  /** Where on the map a finger or a mouse is held, in pixels from its middle. */
  let pointed: Point | null = null;
  /** Which way a mouse is from the middle of the map, null while it is off it. */
  let look: number | null = null;

  const listening = new AbortController();
  const { signal } = listening;
  const fromMiddle = ({ offsetX, offsetY }: PointerEvent): Point => ({
    x: offsetX - map.clientWidth / 2,
    y: offsetY - map.clientHeight / 2,
  });
  const letGo = (): void => {
    pointed = null;
  };

  globalThis.addEventListener(
    'keydown',
    (event) => {
      const { code, target, repeat } = event;
      if (isTaken(target)) return;
      if (code === 'Enter') again();
      else if (code === 'Space') {
        event.preventDefault();
        if (!repeat) strike();
      } else if (code in KEYS || code.startsWith('Shift')) {
        event.preventDefault();
        held.add(code);
      }
    },
    { signal },
  );
  globalThis.addEventListener(
    'keyup',
    ({ code }) => {
      held.delete(code);
    },
    { signal },
  );
  globalThis.addEventListener(
    'blur',
    () => {
      held.clear();
      letGo();
    },
    { signal },
  );
  map.addEventListener(
    'pointerdown',
    (event) => {
      // Any other button opens the browser's menu, which swallows its release.
      if (event.button !== 0 || event.ctrlKey) return;
      map.setPointerCapture(event.pointerId);
      pointed = fromMiddle(event);
    },
    { signal },
  );
  map.addEventListener(
    'pointermove',
    (event) => {
      const at = fromMiddle(event);
      if (event.pointerType === 'mouse') look = angleOf(at);
      if (pointed !== null) pointed = event.buttons === 0 ? null : at;
    },
    { signal },
  );
  map.addEventListener(
    'pointerleave',
    () => {
      look = null;
    },
    { signal },
  );
  map.addEventListener('pointerup', letGo, { signal });
  map.addEventListener('pointercancel', letGo, { signal });
  map.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      zoom(Math.exp(event.deltaY / 600));
    },
    { passive: false, signal },
  );

  const keyed = (): Eastward | null => {
    const ways = [...held].flatMap((key) => KEYS[key] ?? []);
    if (ways.length === 0) return null;
    return {
      east: ways.reduce((sum, { east }) => sum + east, 0),
      south: ways.reduce((sum, { south }) => sum + south, 0),
    };
  };

  return {
    read: () => {
      const isFast = held.has('ShiftLeft') || held.has('ShiftRight');
      const keys = keyed();
      if (keys !== null) {
        const { east, south } = keys;
        const isStill = east === 0 && south === 0;
        const go = isStill ? null : Math.atan2(south, east);
        return { go, look, isFast, isIdle: false };
      }
      if (pointed === null)
        return { go: null, look, isFast: false, isIdle: true };
      const isFar = Math.hypot(pointed.x, pointed.y) > STANDS;
      return {
        go: isFar ? angleOf(pointed) : null,
        look: isFar ? null : look,
        isFast,
        isIdle: false,
      };
    },
    dispose: () => {
      listening.abort();
    },
  };
}
