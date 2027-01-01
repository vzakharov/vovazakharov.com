/**
 * What of a board is drawn: the part of it around the screen, or from afar all
 * of it, and how fine its pictures need to be. Both hold for a stretch of
 * panning and zooming, so the cards are drawn again only once the camera leaves
 * it.
 */
import type { Sized } from '@/kernel/shared/typings';

import type { Zoomed } from '@/scene/shared/lib/plane';

import { type Rect, toWorld } from '@/board/shared/lib/camera';

export type View = {
  /** The part of the board drawn, in its own units. */
  area: Rect;
  /** Picture pixels wanted per unit of the board. */
  picturePixels: number;
};

/** Everything, as sharp as it comes: what a printed board shows. */
export const WHOLE_BOARD: View = {
  area: { x: -1e9, y: -1e9, width: 2e9, height: 2e9 },
  picturePixels: Infinity,
};

/** How far past each edge of the screen is drawn, in screens. */
const DRAWN_PAST = 0.5;
/** How far past each edge has to stay drawn, in screens, before more is. */
const KEPT_PAST = 0.15;

/**
 * The zoom up to which the whole board is drawn wherever the camera is: a swipe
 * there crosses hundreds of cards, and putting them in and taking them out
 * stutters, while their pictures are small enough to keep.
 */
const FAR = 0.12;

/** A picture is as sharp at two pixels to a point as an eye needs, and three cost twice the memory. */
const MAX_DENSITY = 2;

export const grown = (rect: Rect, x: number, y = x): Rect => ({
  x: rect.x - x,
  y: rect.y - y,
  width: rect.width + 2 * x,
  height: rect.height + 2 * y,
});

const around = (camera: Zoomed, screen: Sized, past: number): Rect => {
  const width = screen.width / camera.zoom;
  const height = screen.height / camera.zoom;
  return grown(
    { ...toWorld(camera, { x: 0, y: 0 }), width, height },
    width * past,
    height * past,
  );
};

/** In steps of √2, so a pinch changes it every so often rather than every frame. */
const sharpnessAt = (zoom: number, density: number): number =>
  2 ** (Math.ceil(Math.log2(zoom * Math.min(density, MAX_DENSITY)) * 2) / 2);

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

const holds = (outer: Rect, inner: Rect): boolean =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;

/** What to draw for `camera`: `view` itself while it still does. */
export function viewFor(
  camera: Zoomed,
  screen: Sized,
  density: number,
  view?: View,
): View {
  const picturePixels = sharpnessAt(camera.zoom, density);
  return view?.picturePixels === picturePixels &&
    holds(view.area, around(camera, screen, KEPT_PAST))
    ? view
    : {
        area:
          camera.zoom <= FAR
            ? WHOLE_BOARD.area
            : around(camera, screen, DRAWN_PAST),
        picturePixels,
      };
}
