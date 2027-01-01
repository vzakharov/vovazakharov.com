/**
 * The board's camera: a pan offset and a zoom applied to the world layer as
 * one CSS transform, with the screen ↔ world conversions every gesture needs.
 */

import type { Sized } from '@/kernel/shared/typings';

import type { Point, Zoomed } from '@/scene/shared/lib/plane';

export type Rect = Point & Sized;

/** Low enough that `fitTo` shows a board of 40,000 pixels whole on a phone. */
const MIN_ZOOM = 0.005;
const MAX_ZOOM = 3;

const clampZoom = (zoom: number): number =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

export const toWorld = (camera: Zoomed, screen: Point): Point => ({
  x: (screen.x - camera.x) / camera.zoom,
  y: (screen.y - camera.y) / camera.zoom,
});

/** `camera` zoomed by `factor`, the world point under `anchor` staying put. */
export function zoomAt(camera: Zoomed, anchor: Point, factor: number): Zoomed {
  const zoom = clampZoom(camera.zoom * factor);
  const world = toWorld(camera, anchor);
  return {
    zoom,
    x: anchor.x - world.x * zoom,
    y: anchor.y - world.y * zoom,
  };
}

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** A pinch begun at `camera` with fingers at `a` and `b`: where it has the camera once they have moved. */
export function pinchFrom(
  camera: Zoomed,
  a: Point,
  b: Point,
): (a: Point, b: Point) => Zoomed {
  const centre = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const began = apart(a, b);
  return (c, d) => zoomAt(camera, centre, apart(c, d) / began);
}

/** The most of a viewport's width a side margin takes, so a phone's goes to what it shows. */
const SIDE_SHARE = 1 / 16;

/** The camera showing all of `bounds` inside a `viewport`, with a margin, thinner at the sides of a narrow one. */
export function fitTo(bounds: Rect, viewport: Rect, margin = 48): Zoomed {
  const side = Math.min(margin, viewport.width * SIDE_SHARE);
  const zoom = clampZoom(
    Math.min(
      (viewport.width - 2 * side) / Math.max(bounds.width, 1),
      (viewport.height - 2 * margin) / Math.max(bounds.height, 1),
      1,
    ),
  );
  return {
    zoom,
    x:
      viewport.x + (viewport.width - bounds.width * zoom) / 2 - bounds.x * zoom,
    y:
      viewport.y +
      (viewport.height - bounds.height * zoom) / 2 -
      bounds.y * zoom,
  };
}

export function union(rects: readonly Rect[]): Rect | undefined {
  if (rects.length === 0) return undefined;
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export const centreOf = (rect: Rect): Point => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

/**
 * Where the segment from `rect`'s centre towards `target` leaves `rect` — so a
 * line between two items starts and ends at their edges, not under them.
 */
export function edgePoint(rect: Rect, target: Point): Point {
  const { x: cx, y: cy } = centreOf(rect);
  const dx = target.x - cx;
  const dy = target.y - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const t = Math.min(
    dx === 0 ? Infinity : rect.width / 2 / Math.abs(dx),
    dy === 0 ? Infinity : rect.height / 2 / Math.abs(dy),
  );
  return { x: cx + dx * t, y: cy + dy * t };
}
