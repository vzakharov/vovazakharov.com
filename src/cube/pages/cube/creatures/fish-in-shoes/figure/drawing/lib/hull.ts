import { clamp, lerp } from '@/scene/shared/lib/ease';

import {
  loft,
  minus,
  type Quad,
  type Ring,
  type Room,
  type Vec3,
} from '@/cube/entities/world';

import type { Dot } from './drawn';
import { type Patch, type Placing, type Side, turnedOut } from './patch';

/** A solid cut across so far right of the sheet: its middle, and half of how high and how thick it is. */
export type Cut = Record<'right' | 'middle' | 'high' | 'wide', number>;

/** What was drawn from the side, made round: a skin through its cuts, and things laid on it where they were drawn. */
export type Hull = {
  cutAt: (right: number) => Cut;
  /** The point of the skin over a `dot` of the drawing on one `side` of it, `lifted` off it a little. */
  on: (dot: Dot, side: Side, lifted: number) => Vec3;
  /** `dots` laid on it as one face, seen from that side. */
  laid: (
    corners: readonly [Dot, Dot, Dot, Dot],
    side: Side,
    lifted: number,
    tint: number,
  ) => Patch;
  /** The same, cut small enough to go round it, its left edge and its right each `lifted` off by so much. */
  spread: (
    corners: readonly [Dot, Dot, Dot, Dot],
    side: Side,
    lifted: readonly [left: number, right: number],
    tint: number,
  ) => Patch[];
  /** The whole skin in one pen. */
  skinned: (room: Room, place: Placing, paint: number) => Quad[];
};

/** How far off its middle, of half its height, a thing may be laid on a hull. */
const MOST_OFF = 0.97;

/** How big a piece of what is `spread` on a hull may be, down it and along it. */
const PIECE = [7, 16] as const;

/** The value at `x` on the way through `dots`, held to the first and the last. */
export function along(dots: readonly Dot[], x: number): number {
  const next = dots.findIndex(([at]) => at >= x);
  const [from, to] = [dots[next - 1] ?? dots[0], dots[next] ?? dots.at(-1)];
  if (from === undefined || to === undefined) throw new Error('No way to go');
  return to[0] - from[0] < 1e-9
    ? to[1]
    : lerp(from[1], to[1], clamp((x - from[0]) / (to[0] - from[0]), 0, 1));
}

/** The corners of a cut from its middle up, as high and as thick as they are of its half. */
const cornersOf = (sides: number): readonly Dot[] =>
  Array.from({ length: Math.floor(sides / 4) + 1 }, (_, at): Dot => {
    const angle = (2 * Math.PI * at) / sides;
    return [Math.sin(angle), Math.cos(angle)];
  });

/** `cut` shut but for a slit, `by` further right. */
const shutCut = ({ right, middle, high, wide }: Cut, by: number): Cut => ({
  right: right + by,
  middle,
  high: high * 0.05,
  wide: wide * 0.05,
});

/** How many pieces `long` each of them covers the longer of two sides, told by where each goes. */
const piecesOver = (one: number, other: number, long: number): number =>
  Math.max(1, Math.ceil(Math.max(Math.abs(one), Math.abs(other)) / long));

/** The hull through `cuts`, told from left to right, each of so many `sides`. */
export function hullOf(cuts: readonly Cut[], sides: number): Hull {
  const corners = cornersOf(sides);
  const [first, last] = [cuts[0], cuts.at(-1)];
  if (first === undefined || last === undefined) throw new Error('No hull');

  const cutAt = (right: number): Cut => {
    const held = clamp(right, first.right, last.right);
    const next = Math.max(
      1,
      cuts.findIndex((cut) => cut.right >= held),
    );
    const [a, b] = [cuts[next - 1] ?? first, cuts[next] ?? last];
    const share = clamp((held - a.right) / (b.right - a.right), 0, 1);
    return {
      right: held,
      middle: lerp(a.middle, b.middle, share),
      high: lerp(a.high, b.high, share),
      wide: lerp(a.wide, b.wide, share),
    };
  };

  const on: Hull['on'] = ([right, down], side, lifted) => {
    const { middle, high, wide } = cutAt(right);
    const off = clamp((down - middle) / high, -MOST_OFF, MOST_OFF);
    const out = along(corners, Math.abs(off));
    const [below, beside] = [off / high, out / wide];
    const long = Math.hypot(below, beside);
    return [
      right,
      middle + off * high + (lifted * below) / long,
      side * (out * wide + (lifted * beside) / long),
    ];
  };

  return {
    cutAt,
    on,
    laid: ([a, b, c, d], side, lifted, tint) => {
      const laid = (dot: Dot) => on(dot, side, lifted);
      return turnedOut(
        { at: [laid(a), laid(b), laid(c), laid(d)], pen: tint },
        side,
      );
    },
    spread: ([a, b, c, d], side, [front, back], tint) => {
      const downs = piecesOver(b[1] - a[1], c[1] - d[1], PIECE[0]);
      const acrosses = piecesOver(d[0] - a[0], c[0] - b[0], PIECE[1]);
      const at = (down: number, across: number): Vec3 => {
        const [y, x] = [down / downs, across / acrosses];
        const mixed = (axis: 0 | 1) =>
          lerp(lerp(a[axis], b[axis], y), lerp(d[axis], c[axis], y), x);
        return on([mixed(0), mixed(1)], side, lerp(front, back, x));
      };
      return Array.from({ length: downs * acrosses }, (_, nth) => {
        const [down, across] = [Math.floor(nth / acrosses), nth % acrosses];
        const piece = [
          at(down, across),
          at(down + 1, across),
          at(down + 1, across + 1),
          at(down, across + 1),
        ] as const;
        return turnedOut({ at: piece, pen: tint }, side);
      });
    },
    skinned: (room, place, paint) => {
      const ended = [shutCut(first, -0.5), ...cuts, shutCut(last, 0.5)];
      const rings = ended.map(({ right, middle, high, wide }): Ring => {
        const centre = place([right, middle, 0]);
        return {
          centre,
          wide: minus(place([right, middle, wide]), centre),
          thick: minus(place([right, middle - high, 0]), centre),
        };
      });
      return loft(rings, room, { surface: 'paper', paint, sides });
    },
  };
}
