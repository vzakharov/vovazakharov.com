/**
 * The glass a board is seen through: the camera, and the pointer and wheel that
 * move it. Every move is one transform on `lens`; `onView` hears only when what
 * is drawn has to change.
 */
import type { CanDispose } from '@/kernel/shared/typings';

import type { ClientPoint, Point, Zoomed } from '@/scene/shared/lib/plane';

import { fitTo, pinchFrom, type Rect, zoomAt } from '@/board/shared/lib/camera';
import { createLift } from '@/board/shared/lib/lift';
import { onLink } from '@/board/shared/lib/on-link';

import { type View, viewFor } from '../lib/view.ts';

export type Glass = CanDispose & {
  /** All of `rect` on the screen, at most at its own size, `fitTo`'s `margin` around it. */
  show: (rect: Rect, margin?: number) => void;
  /** Closer by `factor`, about the screen's centre. */
  zoomBy: (factor: number) => void;
  look: (camera: Zoomed) => void;
};

/** Where a drag began, and the camera as it was then. */
type Drag = { grabbed: Point; from: Zoomed };

export function createGlass(
  stage: HTMLElement,
  lens: HTMLElement,
  onView: (view: View) => void,
): Glass {
  let camera: Zoomed = { x: 0, y: 0, zoom: 1 };
  let view: View | undefined;
  let drag: Drag | undefined;
  let pinch: ReturnType<typeof pinchFrom> | undefined;
  const pointers = new Map<number, Point>();
  const lift = createLift(lens.classList, () => camera.zoom);

  const screen = (): Rect => {
    const { width, height } = stage.getBoundingClientRect();
    return { x: 0, y: 0, width, height };
  };

  const on = ({ clientX, clientY }: ClientPoint): Point => {
    const { left, top } = stage.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  };

  /** `isPan` for a frame that only moves the camera. */
  const look = (next: Zoomed, isPan = false): void => {
    camera = next;
    lens.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`;
    if (isPan) lift.pan();
    else lift.rest();
    const needed = viewFor(camera, screen(), window.devicePixelRatio, view);
    if (needed === view) return;
    view = needed;
    onView(view);
  };

  const bound = new AbortController();
  const { signal } = bound;

  stage.addEventListener(
    'pointerdown',
    (event) => {
      if (onLink(event.target)) return;
      const point = on(event);
      pointers.set(event.pointerId, point);
      stage.setPointerCapture(event.pointerId);
      const [a, b] = [...pointers.values()];
      if (pointers.size === 2 && a !== undefined && b !== undefined) {
        drag = undefined;
        pinch = pinchFrom(camera, a, b);
      } else drag = { grabbed: point, from: camera };
    },
    { signal },
  );

  stage.addEventListener(
    'pointermove',
    (event) => {
      if (!pointers.has(event.pointerId)) return;
      const point = on(event);
      pointers.set(event.pointerId, point);
      const [a, b] = [...pointers.values()];
      if (pinch !== undefined && a !== undefined && b !== undefined)
        look(pinch(a, b));
      else if (drag !== undefined) {
        const { grabbed, from } = drag;
        look(
          {
            ...from,
            x: from.x + point.x - grabbed.x,
            y: from.y + point.y - grabbed.y,
          },
          true,
        );
      }
    },
    { signal },
  );

  const release = (event: PointerEvent): void => {
    pointers.delete(event.pointerId);
    if (pointers.size >= 2) return;
    pinch = undefined;
    // The finger a pinch leaves on the glass goes on as a drag.
    const [left] = pointers.values();
    drag = left && { grabbed: left, from: camera };
  };
  stage.addEventListener('pointerup', release, { signal });
  stage.addEventListener('pointercancel', release, { signal });

  stage.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      if (event.ctrlKey)
        look(zoomAt(camera, on(event), Math.exp(-event.deltaY / 200)));
      else
        look(
          {
            ...camera,
            x: camera.x - event.deltaX,
            y: camera.y - event.deltaY,
          },
          true,
        );
    },
    { passive: false, signal },
  );

  window.addEventListener(
    'resize',
    () => {
      look(camera);
    },
    { signal },
  );

  return {
    show: (rect, margin) => {
      look(fitTo(rect, screen(), margin));
    },
    zoomBy: (factor) => {
      const { width, height } = screen();
      look(zoomAt(camera, { x: width / 2, y: height / 2 }, factor));
    },
    look,
    dispose: () => {
      bound.abort();
    },
  };
}
