import type { Sized } from '@/kernel/shared/typings';

import type { Cornered, Point, Square } from '@/scene/shared/lib/plane';

import { CORNER_AT, type WithCorner } from '@/cube/entities/world';

export type Box = Cornered & Sized;

/** A line aslant that light stops at: a point of it, and which way from it the light is. */
type Slope = Point & Record<'east' | 'south', number>;

/** A box of light, less what of it is past any of the lines it lies `within`. */
export type LitShape = Box & { within: readonly Slope[] };

/** Whatever is of a room's square, by where that is on the canvas. */
export type OnCanvas = { at: Square };

/** A corner of a square that a slanted wall runs across. */
export type CutCorner = OnCanvas & WithCorner;

/** How far from a corner, along either side of it, a line `off` a slanted wall runs, away from it where that is below zero, in shares of the side. */
const legOf = (off: number): number => 1 / 2 + off * Math.SQRT2;

/** Where light stops `off` a slanted wall, a share of the square's side: on the room's side of it, or in the corner behind it. */
export function slopeAt(
  { at: { left, top, side }, corner }: CutCorner,
  off: number,
  isBehind = false,
): Slope {
  const { u, v } = CORNER_AT[corner];
  const [east, south] = [1 - 2 * u, 1 - 2 * v];
  const way = isBehind ? -1 : 1;
  const out = legOf(way * off) / 2;
  return {
    x: left + (u + east * out) * side,
    y: top + (v + south * out) * side,
    east: way * east,
    south: way * south,
  };
}

/** The light in the corner behind a slanted wall, `off` that wall, and going on as far past the corner's own two sides. */
export function litBehind(cut: CutCorner, off: number): LitShape {
  const { left, top, side } = cut.at;
  const { u, v } = CORNER_AT[cut.corner];
  const long = legOf(-off) + 2 * off;
  const start = (at: number): number => (at === 0 ? -off : 1 + off - long);
  return {
    left: left + start(u) * side,
    top: top + start(v) * side,
    width: long * side,
    height: long * side,
    within: [slopeAt(cut, off, true)],
  };
}

/** What of a shape is on the light's side of `line`, its corners in turn. */
function cutBy(shape: readonly Point[], line: Slope): Point[] {
  const off = ({ x, y }: Point): number =>
    line.east * (x - line.x) + line.south * (y - line.y);
  return shape.flatMap((from, i) => {
    const to = shape[(i + 1) % shape.length] ?? from;
    const [near, far] = [off(from), off(to)];
    const kept = near >= 0 ? [from] : [];
    if (near * far >= 0) return kept;
    const share = near / (near - far);
    const met = {
      x: from.x + (to.x - from.x) * share,
      y: from.y + (to.y - from.y) * share,
    };
    return [...kept, met];
  });
}

/** The corners of a box of light, clockwise, less what is past its lines. */
export function outlineOf({
  left,
  top,
  width,
  height,
  within,
}: LitShape): Point[] {
  const [right, foot] = [left + width, top + height];
  let shape: Point[] = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: foot },
    { x: left, y: foot },
  ];
  for (const line of within) shape = cutBy(shape, line);
  return shape;
}
