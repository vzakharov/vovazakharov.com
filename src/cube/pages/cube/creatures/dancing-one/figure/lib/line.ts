import { lerp } from '@/scene/shared/lib/ease';

import {
  cross,
  dot,
  type InRoomOf,
  minus,
  plus,
  type Quad,
  type Room,
  times,
  unit,
  UP,
  type Vec3,
} from '@/cube/entities/world';
import { bar, type Made, panel } from '@/cube/features/happenings';

import {
  type Grown,
  type Held,
  onItsWay,
  PIXEL,
  type Placing,
  type Scaled,
} from './pose';

/** The two pens of the sheet, and the paper it is all still made of, tinged by the pen that goes round it. */
export const GREEN_PEN: Made = { stuff: 'fabric', tint: 0x1f_52_12 };
export const BLUE_PEN: Made = { stuff: 'fabric', tint: 0x1c_2f_8f };
export const BARE_PAPER: Made = { stuff: 'paper', tint: 0xf4_f1_e6 };
export const BLUE_PAPER: Made = { stuff: 'paper', tint: 0xb6_c2_ec };
export const GREEN_PAPER: Made = { stuff: 'paper', tint: 0xcc_de_b4 };
/** What is up a sleeve or a trouser leg: nobody. */
export const HOLLOW: Made = { stuff: 'fabric', tint: 0x12_14_16 };

/** A figure's room, and where its points are there. */
type Placed = InRoomOf & { place: Placing };

/** What a figure is drawn with, a line of it `inkWide` thick, in room sides. */
export type Drafting = Placed & { inkWide: number };

/** The middle of `points`. */
export const centroid = (points: readonly Vec3[]): Vec3 => {
  let sum: Vec3 = [0, 0, 0];
  for (const point of points) sum = plus(sum, point);
  return times(sum, 1 / Math.max(1, points.length));
};

/** A line drawn through `points`. */
export const inked = (
  { room, place, inkWide }: Drafting,
  points: readonly Vec3[],
  pen: Made,
): Quad[] =>
  points.slice(1).flatMap((to, nth) => {
    const [a, b] = [place(points[nth] ?? to), place(to)];
    const run = minus(b, a);
    if (Math.hypot(...run) < 1e-6) return [];
    // Each goes a little past its ends, so that corners are not notched.
    const past = times(unit(run), inkWide * 0.35);
    return bar(
      room,
      [minus(a, past), plus(b, past)],
      [inkWide, inkWide],
      UP,
      pen,
    );
  });

/** A line drawn round through `points`, back to the first. */
export const inkedRound = (
  drafting: Drafting,
  points: readonly Vec3[],
  pen: Made,
): Quad[] => inked(drafting, [...points, ...points.slice(0, 1)], pen);

/** The face through four `corners`, seen from the side away from `inside`; nothing where they make none. */
function faceOff(
  { room, place }: Placed,
  corners: readonly [Vec3, Vec3, Vec3, Vec3],
  inside: Vec3,
  made: Made,
): Quad[] {
  const [a, b, c, d] = [
    place(corners[0]),
    place(corners[1]),
    place(corners[2]),
    place(corners[3]),
  ];
  const over = cross(minus(b, a), minus(c, a));
  if (Math.hypot(...over) < 1e-12) return [];
  const isOut = dot(over, minus(a, place(inside))) >= 0;
  return [panel(room, isOut ? [a, b, c, d] : [d, c, b, a], made)];
}

/** The skin between `rings` of as many points each, one after another. */
export const tube = (
  drafting: Placed,
  rings: ReadonlyArray<readonly Vec3[]>,
  made: Made,
): Quad[] =>
  rings.slice(1).flatMap((to, nth) => {
    const from = rings[nth] ?? to;
    const inside = centroid([...from, ...to]);
    return to.flatMap((corner, i) => {
      const next = (i + 1) % to.length;
      const [a, b, c] = [from[i], from[next], to[next]];
      return a === undefined || b === undefined || c === undefined
        ? []
        : faceOff(drafting, [a, b, c, corner], inside, made);
    });
  });

/** The flat lid on `ring`, an outline of an even count of points, seen from the side away from `inside`. */
export function lid(
  drafting: Placed,
  ring: readonly Vec3[],
  inside: Vec3,
  made: Made,
): Quad[] {
  const last = ring.length - 1;
  return Array.from({ length: Math.ceil(last / 2) }, (_, i) => {
    const [a, b, c, d] = [
      ring[i],
      ring[i + 1],
      ring[last - i - 1],
      ring[last - i],
    ];
    return a === undefined ||
      b === undefined ||
      c === undefined ||
      d === undefined
      ? []
      : faceOff(drafting, [a, b, c, d], inside, made);
  }).flat();
}

/** A pen's line on the sheet, as wide as it stands in the room. */
const INK_WIDE = 11 * PIXEL;

/** A figure to be put together: how it holds itself, where that has its points, a pixel of it so many room sides, and how thick its lines are beside the big one's. */
type Whole<Shape> = Held<Shape> & {
  placed: (held: Shape, pixel: number) => Placing;
  inked: number;
};

/** Puts a figure together a part at a time, each as far off its sheet as that has come, and `sunk` so many pixels: nothing of one that is all still on it. */
export function partsOf<Shape, Part>(
  room: Room,
  { held, placed, inked: bold }: Whole<Shape>,
  { pixel, thickOf = () => 1, drawn }: Scaled & Partial<Grown<Shape, Part>>,
) {
  const stands = placed(held, pixel);
  const lies = drawn === undefined ? stands : placed(drawn.held, drawn.pixel);
  return (name: Part, of: (drafting: Drafting) => Quad[], sunk = 0): Quad[] => {
    const thick = thickOf(name);
    if (thick === null) return [];
    const come = drawn?.comeOf(name) ?? 1;
    const place = onItsWay(stands, lies, come);
    const big = lerp(drawn?.pixel ?? pixel, pixel, come) / PIXEL;
    return of({
      room,
      place: ([ahead, high, across]) =>
        place([ahead * thick, high - sunk, across]),
      inkWide: INK_WIDE * big * bold,
    });
  };
}
