import type { PointerEvent, WheelEvent } from 'react';

import { panned, type View, zoomed } from '../model/view';

/** How much one pixel of wheel travel zooms by, as a power of e. */
const WHEEL_ZOOM = 0.0015;

type Point = { x: number; y: number };

const middleOf = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * The pointer handlers that pan and zoom the view `view` reads and `move`
 * writes, on an element filling the canvas whose size `size` gives: one
 * pointer drags, two pinch about their middle, the wheel zooms about the
 * pointer.
 */
export function gestures(
  view: () => View | null,
  move: (next: View) => void,
  size: () => { width: number; height: number },
) {
  const down = new Map<number, Point>();
  const at = (event: PointerEvent | WheelEvent): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const lifted = (event: PointerEvent): void => {
    down.delete(event.pointerId);
  };
  return {
    onPointerDown: (event: PointerEvent) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      down.set(event.pointerId, at(event));
    },
    onPointerMove: (event: PointerEvent) => {
      const was = down.get(event.pointerId);
      const shown = view();
      if (was === undefined || shown === null) return;
      const now = at(event);
      const other = [...down].find(([id]) => id !== event.pointerId)?.[1];
      down.set(event.pointerId, now);
      if (other === undefined) {
        move(panned(shown, now.x - was.x, now.y - was.y));
        return;
      }
      const before = middleOf(was, other);
      const after = middleOf(now, other);
      const by = apart(now, other) / Math.max(1, apart(was, other));
      const pinched = zoomed(shown, by, size(), after.x, after.y);
      move(panned(pinched, after.x - before.x, after.y - before.y));
    },
    onPointerUp: lifted,
    onPointerCancel: lifted,
    onWheel: (event: WheelEvent) => {
      const shown = view();
      if (shown === null) return;
      const { x, y } = at(event);
      move(zoomed(shown, Math.exp(-event.deltaY * WHEEL_ZOOM), size(), x, y));
    },
  };
}
