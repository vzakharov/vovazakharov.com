import type { Point as Spot } from '@/scene/shared/lib/plane';

import type { Span } from '@/arcade/shared/glass';

export type Box = Spot & Span;

/**
 * A picture in ink numbers, row by row; which ink is which colour is the
 * hardware's to say. In one laid over another, 0 is see-through.
 */
export type Canvas = Readonly<Span> & { readonly dots: Uint8Array };

/** Whether a thing is drawn in lines, as on a tube that has no dots. */
export type Wiry = { isWire: boolean };

export const canvasOf = (wide: number, tall: number): Canvas => ({
  wide,
  tall,
  dots: new Uint8Array(wide * tall),
});

export const inkAt = (
  { wide, tall, dots }: Canvas,
  x: number,
  y: number,
): number =>
  x < 0 || y < 0 || x >= wide || y >= tall ? 0 : (dots[y * wide + x] ?? 0);

/** A dot at whole `x` and `y`; nothing where that is off the canvas. */
export function dot(
  { wide, tall, dots }: Canvas,
  x: number,
  y: number,
  ink: number,
): void {
  if (x < 0 || y < 0 || x >= wide || y >= tall) return;
  dots[y * wide + x] = ink;
}

export function fill(
  { wide, tall, dots }: Canvas,
  box: Box,
  ink: number,
): void {
  const from = Math.max(0, Math.round(box.x));
  const to = Math.min(wide, Math.round(box.x + box.wide));
  const last = Math.min(tall, Math.round(box.y + box.tall));
  if (to <= from) return;
  for (let y = Math.max(0, Math.round(box.y)); y < last; y += 1) {
    dots.fill(ink, y * wide + from, y * wide + to);
  }
}

/** The four sides of `box`, a dot thick. */
export function frame(canvas: Canvas, box: Box, ink: number): void {
  const { x, y, wide, tall } = box;
  fill(canvas, { x, y, wide, tall: 1 }, ink);
  fill(canvas, { x, y: y + tall - 1, wide, tall: 1 }, ink);
  fill(canvas, { x, y, wide: 1, tall }, ink);
  fill(canvas, { x: x + wide - 1, y, wide: 1, tall }, ink);
}

/** The longest line drawn, in dots: one longer comes of a point behind the eye. */
const LONGEST = 2048;

export function line(canvas: Canvas, from: Spot, to: Spot, ink: number): void {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const steps = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
  if (steps > LONGEST) return;
  for (let step = 0; step <= steps; step += 1) {
    const x = Math.round(from.x + (dx * step) / steps);
    const y = Math.round(from.y + (dy * step) / steps);
    dot(canvas, x, y, ink);
  }
}

/** Fills the polygon whose corners are `points`, in order. */
export function polygon(
  { wide, tall, dots }: Canvas,
  points: readonly Spot[],
  ink: number,
): void {
  let [top, bottom] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const { y } of points) {
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const last = Math.min(tall - 1, Math.ceil(bottom));
  for (let y = Math.max(0, Math.floor(top)); y <= last; y += 1) {
    const crossed: number[] = [];
    const middle = y + 0.5;
    for (const [n, a] of points.entries()) {
      const b = points[(n + 1) % points.length] ?? a;
      if (a.y <= middle === b.y <= middle) continue;
      crossed.push(a.x + ((middle - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
    crossed.sort((one, other) => one - other);
    for (let n = 0; n + 1 < crossed.length; n += 2) {
      const from = Math.max(0, Math.round(crossed[n] ?? 0));
      const to = Math.min(wide, Math.round(crossed[n + 1] ?? 0));
      if (to > from) dots.fill(ink, y * wide + from, y * wide + to);
    }
  }
}
