import type { CanDispose } from '@/kernel/shared/typings';

import type { Ordinate, Point } from '@/scene/shared/lib/plane';

import {
  jump,
  type Race,
  steer,
  turnBack,
  YOUR_PLACE,
} from '@/tsim-demo/entities/race';

export type Steered = {
  /** The race as it now is: a new one takes its place each time you start over. */
  race: () => Race;
  onPause: () => void;
  /** The pointer has moved, which shows even before the race. */
  onAim: () => void;
};

export type Controls = CanDispose & {
  /** Lets go of every key. */
  release: () => void;
};

/** How far the mouse has to move to take over from the keys again, in pixels. */
const REALLY_MOVED = 8;

/** A finger jumps by touching for less than this, in milliseconds, without moving further than this, in pixels. */
const TAP_MS = 260;
const TAP_PX = 14;

const STEERS = new Map<string, -1 | 1>([
  ['ArrowUp', -1],
  ['ArrowDown', 1],
]);
const KEYS = new Set([...STEERS.keys(), 'ArrowLeft', 'ArrowRight', ' ']);

/**
 * A mouse steers by moving and jumps on a click, and a finger by dragging and
 * tapping. The arrows steer, hurry and hold back, and the space bar jumps.
 */
export function bindControls(
  canvas: HTMLCanvasElement,
  { race, onPause, onAim }: Steered,
): Controls {
  const down = new Set<string>();
  let rested: Point | null = null;
  let press: (Ordinate & { at: number }) | null = null;

  /** While you wait, a click behind you turns you back. Any other click jumps. */
  const poke = ({ clientX }: PointerEvent) => {
    const { you, view } = race();
    const x = clientX - canvas.getBoundingClientRect().left;
    if (you.waited > 0 && x < view.across * YOUR_PLACE - 14) turnBack(you);
    else jump(you);
  };
  const setThrottle = () => {
    const { steering } = race();
    const hurry = down.has('ArrowRight');
    const slow = down.has('ArrowLeft');
    if (hurry === slow) steering.throttle = 0;
    else steering.throttle = hurry ? 1 : -1;
  };
  const release = () => {
    down.clear();
    race().steering.held = 0;
    setThrottle();
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' && event.buttons === 0) return;
    const { steering } = race();
    const { clientX: x, clientY: y } = event;
    if (steering.aim === null) {
      rested ??= { x, y };
      if (Math.hypot(x - rested.x, y - rested.y) < REALLY_MOVED) return;
    }
    rested = null;
    steering.picked = null;
    steering.aim = y - canvas.getBoundingClientRect().top;
    onAim();
  };
  const onDown = (event: PointerEvent) => {
    if (race().phase !== 'on') return;
    if (event.pointerType !== 'mouse') {
      press = { at: event.timeStamp, y: event.clientY };
    } else if (event.button === 0) poke(event);
  };
  const onUp = (event: PointerEvent) => {
    if (
      press &&
      event.timeStamp - press.at < TAP_MS &&
      Math.abs(event.clientY - press.y) < TAP_PX
    ) {
      poke(event);
    }
    press = null;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { phase, steering, you } = race();
    if (phase !== 'on') return;
    const { key, repeat, ctrlKey, metaKey, altKey } = event;
    if (key === 'Escape') {
      release();
      onPause();
    }
    if (!KEYS.has(key) || ctrlKey || metaKey || altKey) {
      return;
    }
    event.preventDefault();
    const step = STEERS.get(key);
    if (step && repeat) {
      steering.held = step;
      steering.picked = null;
    }
    if (repeat) return;
    down.add(key);
    setThrottle();
    if (step) {
      rested = null;
      steer(race(), step);
    }
    if (key === ' ') jump(you);
    if (key === 'ArrowLeft') turnBack(you);
    if (key === 'ArrowRight') you.goingBack = false;
  };
  const onKeyUp = ({ key }: KeyboardEvent) => {
    down.delete(key);
    if (STEERS.has(key)) race().steering.held = 0;
    setThrottle();
  };

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  globalThis.addEventListener('keydown', onKeyDown);
  globalThis.addEventListener('keyup', onKeyUp);
  globalThis.addEventListener('blur', release);
  return {
    release,
    dispose: () => {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      globalThis.removeEventListener('keydown', onKeyDown);
      globalThis.removeEventListener('keyup', onKeyUp);
      globalThis.removeEventListener('blur', release);
    },
  };
}
