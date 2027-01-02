import { JARREN } from '@/cube/features/creatures';

/** A point of the sheet, in its pixels: across it, and down it. */
export type Flat = readonly [x: number, y: number];

/** A pixel of the sheet by what the strokes are kept in. */
const PER_POINT = 1.6;

/** The pen's own line `name`, every point of it. */
export function lineOf(name: keyof typeof JARREN): Flat[] {
  const { points } = JARREN[name];
  return Array.from(
    { length: points.length / 2 },
    (_, i): Flat => [
      (points[2 * i] ?? 0) * PER_POINT,
      (points[2 * i + 1] ?? 0) * PER_POINT,
    ],
  );
}

/** `points` with every one left out that is nearer than `apart` to the one kept before it. */
export function thinned(points: readonly Flat[], apart: number): Flat[] {
  const kept: Flat[] = [];
  for (const [i, point] of points.entries()) {
    const last = kept.at(-1);
    const isFar =
      last === undefined ||
      Math.hypot(point[0] - last[0], point[1] - last[1]) >= apart;
    if (isFar || i === points.length - 1) kept.push(point);
  }
  return kept;
}
