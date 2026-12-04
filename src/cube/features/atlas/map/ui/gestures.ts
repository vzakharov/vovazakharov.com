import type { PointerEvent } from 'react';

import type { Sized } from '@/kernel/shared/typings';

import type { ClientPoint, Point } from '@/scene/shared/lib/plane';

import { type MapView, panned, zoomed } from '../model/view';

/** How much one pixel of wheel travel zooms by, as a power of e. */
const WHEEL_ZOOM = 0.0015;
/** The same for a trackpad's pinch, which Chrome sends as a Ctrl wheel of a few pixels a step. */
const PINCH_ZOOM = 0.01;

const middleOf = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** `event`'s point in the box of `element`. */
const pointIn = (
  element: Element,
  { clientX, clientY }: ClientPoint,
): Point => {
  const box = element.getBoundingClientRect();
  return { x: clientX - box.left, y: clientY - box.top };
};

/**
 * Safari's pinch, which no DOM typing knows: its scale since it began and
 * where it is, null for an event carrying neither.
 */
function pinchOf(event: Event): (ClientPoint & { scale: number }) | null {
  if (!('scale' in event && 'clientX' in event && 'clientY' in event))
    return null;
  const { scale, clientX, clientY } = event;
  return typeof scale === 'number' &&
    typeof clientX === 'number' &&
    typeof clientY === 'number'
    ? { scale, clientX, clientY }
    : null;
}

/**
 * What pans and zooms the view `view` reads and `move` writes, on an element
 * filling the canvas whose size `size` gives: one pointer drags, two pinch
 * about their middle, the wheel and a trackpad's pinch zoom about the
 * pointer. `pointer` goes on the element as React handlers; `bind` adds the
 * wheel and Safari's gestures natively, since React's wheel listener is
 * passive and so cannot keep a pinch from zooming the page instead.
 */
export function gestures(
  view: () => MapView | null,
  move: (next: MapView) => void,
  size: () => Sized,
) {
  const down = new Map<number, Point>();
  const at = (event: PointerEvent): Point =>
    pointIn(event.currentTarget, event);
  const lifted = (event: PointerEvent): void => {
    down.delete(event.pointerId);
  };
  const zoomAt = (element: HTMLElement, by: number, where: ClientPoint) => {
    const shown = view();
    if (shown === null) return;
    const { x, y } = pointIn(element, where);
    move(zoomed(shown, by, size(), x, y));
  };
  return {
    pointer: {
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
    },
    /** Takes the wheel and Safari's pinch on `element` for the map, until the returned call. */
    bind: (element: HTMLElement): (() => void) => {
      const wheel = (event: WheelEvent) => {
        event.preventDefault();
        const rate = event.ctrlKey ? PINCH_ZOOM : WHEEL_ZOOM;
        zoomAt(element, Math.exp(-event.deltaY * rate), event);
      };
      let pinch = 1;
      const gesture = (event: Event) => {
        event.preventDefault();
        const pinched = pinchOf(event);
        if (event.type === 'gesturestart' || pinched === null) {
          pinch = 1;
          return;
        }
        zoomAt(element, pinched.scale / pinch, pinched);
        pinch = pinched.scale;
      };
      element.addEventListener('wheel', wheel, { passive: false });
      element.addEventListener('gesturestart', gesture);
      element.addEventListener('gesturechange', gesture);
      return () => {
        element.removeEventListener('wheel', wheel);
        element.removeEventListener('gesturestart', gesture);
        element.removeEventListener('gesturechange', gesture);
      };
    },
  };
}
