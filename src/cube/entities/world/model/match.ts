import { cross3, dot3, scaled, unit3, type Vec3 } from '@/gpu/shared/view';

import type { Lying } from './pose';
import { box, minus, plus, type Quad } from './quad';
import type { Room } from './room';

/**
 * A match, in room sides of the floor it lies on: how long and thick its stick
 * is, and its head. On floor 1 it is 9 cm by 4 mm.
 */
export const MATCH = {
  long: 0.018,
  thick: 0.0008,
  head: 0.0014,
  headLong: 0.0022,
} as const;

const PAINTS = { stick: 0xd8_b8_80, head: 0xa8_14_10, char: 0x12_10_0e };

/** How much of the stick a match burns down, of its length: to just over the fingers it is pinched in. */
const BURNS = 0.45;

/** Where a match is: the tail of its stick, and the way from it to the head, unit. */
export type MatchAt = { tail: Vec3; pointing: Vec3 };

/** How far up its stick from the tail a match `burnt` of the way down is still whole. */
const wholeTo = (burnt: number): number =>
  MATCH.long - MATCH.headLong - burnt * BURNS * MATCH.long;

/** Where the flame of a match `burnt` of the way down sits, a room side `side` long. */
export const burningAt = (
  { tail, pointing }: MatchAt,
  side: number,
  burnt: number,
): Vec3 => plus(tail, scaled(pointing, wholeTo(burnt) * side));

/** How far apart loose matches lie, and how much further round each points than the last. */
const SCATTER = { apart: 0.0034, turned: 0.13 };

/** `count` loose matches found at `lying`, side by side where a matchbox would lie. */
export const matchesAt = (
  { at: [x, y, z], yaw }: Lying,
  count: number,
): MatchAt[] =>
  Array.from({ length: count }, (_, i) => {
    const off = i - (count - 1) / 2;
    const aside = off * SCATTER.apart;
    const turn = yaw + off * SCATTER.turned;
    const along: Vec3 = [Math.cos(turn), 0, Math.sin(turn)];
    const middle: Vec3 = [
      x - aside * Math.sin(yaw),
      y + MATCH.head / 2,
      z + aside * Math.cos(yaw),
    ];
    return {
      tail: minus(middle, scaled(along, MATCH.long / 2)),
      pointing: along,
    };
  });

/**
 * A match's quads in a frame where a room side is `side` long, `burnt` of the
 * way down.
 */
export function matchQuads(
  { tail: foot, pointing: along }: MatchAt,
  side: number,
  room: Room,
  burnt = 0,
): Quad[] {
  // Any way but its own to square its sides by.
  const aside: Vec3 = Math.abs(along[1]) < 0.7 ? [0, 1, 0] : [0.3, 0, 1];
  const p = unit3(minus(aside, scaled(along, dot3(aside, along))));
  const q = cross3(along, p);
  const stick = (from: number, to: number, thick: number, paint: number) =>
    box(
      plus(
        plus(foot, scaled(along, from * side)),
        scaled(plus(p, q), (-thick / 2) * side),
      ),
      [
        scaled(p, thick * side),
        scaled(q, thick * side),
        scaled(along, (to - from) * side),
      ],
      room,
      'wood',
      paint,
    );
  const { long, thick, head, headLong } = MATCH;
  const neck = long - headLong;
  const charred = wholeTo(burnt);
  return [
    ...stick(0, charred, thick, PAINTS.stick),
    ...(burnt > 0 ? stick(charred, neck, thick * 0.9, PAINTS.char) : []),
    ...stick(neck, long, head, burnt > 0 ? PAINTS.char : PAINTS.head),
  ];
}
