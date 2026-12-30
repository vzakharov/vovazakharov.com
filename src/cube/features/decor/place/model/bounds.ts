import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import type { Quad, Vec3 } from '@/cube/entities/world';

/** Where a point is along each of five ways: east, up, south, south-east and south-west. */
type Along = readonly [number, number, number, number, number];

/**
 * What a thing takes up of a room, in the room's frame: from where to where
 * along each way. The last two keep one that stands aslant, against a slanted
 * wall, as close as the others keep one that stands square.
 */
export type Bounds = { least: Along; most: Along };

const WAYS = [0, 1, 2, 3, 4] as const;

/** How far along each way two boxes come apart that are one unit apart both east and south. */
const APART = [1, 1, 1, Math.SQRT2, Math.SQRT2] as const;

/** The upright box from its least corner to its greatest. */
export const boxed = ([x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3): Bounds => ({
  least: [x0, y0, z0, (x0 + z0) * Math.SQRT1_2, (z0 - x1) * Math.SQRT1_2],
  most: [x1, y1, z1, (x1 + z1) * Math.SQRT1_2, (z1 - x0) * Math.SQRT1_2],
});

/** The full-height box over the floor from `[x0, z0]` to `[x1, z1]`. */
export const column = (
  x0: number,
  z0: number,
  x1: number,
  z1: number,
): Bounds => boxed([x0, 0, z0], [x1, CEILING_HEIGHT, z1]);

/** From where to where `quads` are along each diagonal. */
function diagonals(quads: readonly Quad[]) {
  let [e0, w0, e1, w1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { corners } of quads) {
    for (const [x, , z] of corners) {
      const [e, w] = [(x + z) * Math.SQRT1_2, (z - x) * Math.SQRT1_2];
      e0 = Math.min(e0, e);
      w0 = Math.min(w0, w);
      e1 = Math.max(e1, e);
      w1 = Math.max(w1, w);
    }
  }
  return { first: [e0, w0] as const, last: [e1, w1] as const };
}

/**
 * What `quads` take up: the box round them or, `isAslant`, no more of its
 * corners than they reach into. Asked tens of thousands of times as a room is
 * stood, so it makes nothing but the bounds.
 */
export function boundsOf(quads: readonly Quad[], isAslant = false): Bounds {
  let [x0, y0, z0] = [Infinity, Infinity, Infinity];
  let [x1, y1, z1] = [-Infinity, -Infinity, -Infinity];
  for (const { corners } of quads) {
    for (const [x, y, z] of corners) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      z0 = Math.min(z0, z);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
      z1 = Math.max(z1, z);
    }
  }
  if (!isAslant) return boxed([x0, y0, z0], [x1, y1, z1]);
  const { first, last } = diagonals(quads);
  return { least: [x0, y0, z0, ...first], most: [x1, y1, z1, ...last] };
}

/** Whether `a` and `b` share any room, nearer than `spare` counting as sharing. */
export const overlap = (a: Bounds, b: Bounds, spare = 0): boolean =>
  WAYS.every((way) => {
    const more = spare * APART[way];
    return (
      a.least[way] < b.most[way] + more && b.least[way] < a.most[way] + more
    );
  });

/** Whether `inner` lies within `outer`, give or take a rounding. */
export const within = (inner: Bounds, outer: Bounds): boolean =>
  WAYS.every(
    (way) =>
      inner.least[way] > outer.least[way] - 1e-9 &&
      inner.most[way] < outer.most[way] + 1e-9,
  );

/** Whether `bounds` keeps out of every one of `zones`, give or take a rounding. */
export const isClear = (bounds: Bounds, zones: readonly Bounds[]): boolean =>
  !zones.some((zone) => overlap(bounds, zone, -1e-9));

/** How near a thing on the floor something on the wall may hang, to any side. */
const BESIDE = 0.06;

/** Whether a thing of `bounds` hangs on a wall, clear of the floor. */
export const hangs = ({ least }: Bounds): boolean => least[1] > 1e-6;

/** The floor under what takes up `bounds`, and all that is over it. */
const footing = ({
  least: [x0, , z0, e0, w0],
  most: [x1, , z1, e1, w1],
}: Bounds): Bounds => ({
  least: [x0, 0, z0, e0, w0],
  most: [x1, CEILING_HEIGHT, z1, e1, w1],
});

/**
 * Whether one of `a` and `b` hangs on a wall where the other stands on the
 * floor: over it, behind it or hard beside it.
 */
export const crowds = (a: Bounds, b: Bounds): boolean =>
  hangs(a) !== hangs(b) && overlap(footing(a), footing(b), BESIDE);

/** `bounds` a quarter of a turn on about the room's middle, from its east side to its south one. */
const quarterOn = ({
  least: [x0, y0, z0, e0, w0],
  most: [x1, y1, z1, e1, w1],
}: Bounds): Bounds => ({
  least: [1 - z1, y0, x0, Math.SQRT1_2 - w1, e0 - Math.SQRT1_2],
  most: [1 - z0, y1, x1, Math.SQRT1_2 - w0, e1 - Math.SQRT1_2],
});

/** What along the room's side `side` is as `bounds` is along the east one. */
export const turnedBounds = (bounds: Bounds, side: number): Bounds =>
  side === 0 ? bounds : turnedBounds(quarterOn(bounds), side - 1);
