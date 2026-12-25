import { pick } from '@/kernel/shared/lib/collections';

import { cross3, scaled } from '@/gpu/shared/view';

import type { Inked, PenKind } from '@/cube/shared/backend-protocol';

import type { Gifted } from './find';
import { loft, type Ring } from './loft';
import type { Drawn } from './matchbox';
import { type Part, PEN_BUILDS, PEN_SHAPES } from './pen-build';
import type { Lying, ThingAt } from './pose';
import type { Purchase } from './price';
import { box, plus, type Quad } from './quad';
import type { Room } from './room';

/** A pen left lying for the taking. */
export type LyingPen = Lying & Inked & Gifted & { as: 'pen' };

/** What taking a pen buys. */
export const purchaseOfPen = ({ room, isWelcome }: LyingPen): Purchase => [
  'pen',
  room.n,
  isWelcome === true ? 0 : 1,
];

/** How far a cap comes off, of the pen's length: clear of the tip. */
const CAP_COMES = 0.62;

/**
 * How far along a pen of `kind`, 0 to 1 from its tail, the middle of its cap is
 * while that is `drawn` of the way off, null where it has none.
 */
export function capAt(kind: PenKind, { drawn }: Drawn): number | null {
  const { capFrom } = PEN_SHAPES[kind];
  return capFrom === null ? null : (capFrom + 1) / 2 + drawn * CAP_COMES;
}

const CAPPED: Drawn = { drawn: 0 };

/**
 * A pen's quads in a frame where a room side is `side` long, its cap coming off
 * on along the pen, off the tip it covers.
 */
export function penQuads(
  { centred, lengthwise: along, faceward: up }: ThingAt,
  side: number,
  room: Room,
  { kind, ink }: Inked,
  { drawn }: Drawn = CAPPED,
): Quad[] {
  const across = cross3(along, up);
  const { barrel, cap, tip, clip } = PEN_BUILDS[kind];
  const shape = PEN_SHAPES[kind];
  const [long, wide] = [shape.long * side, shape.wide * side];
  const half = wide / 2;
  const upTo = (share: number) =>
    plus(centred, scaled(along, (share - 0.5) * long));
  const turned = (parts: readonly Part[], on = 0): Quad[] =>
    parts.flatMap(({ cuts, lofted, isFaceted }) => {
      const quads = loft(
        cuts.map(
          ([share, stout, slant = 0]): Ring => ({
            centre: upTo(share + on),
            wide: scaled(across, stout * half),
            thick: scaled(plus(up, scaled(along, slant)), stout * half),
          }),
        ),
        room,
        lofted(ink),
      );
      return isFaceted === true
        ? // With no normals of the curve's own, each is lit as flat as it is.
          quads.map((quad) =>
            pick(quad, 'corners', 'normal', 'room', 'surface', 'paint'),
          )
        : quads;
    });
  const clipped = 0.3 * wide;
  const off = drawn * CAP_COMES;
  return [
    ...turned(barrel),
    ...(off === 0 ? [] : turned(tip)),
    ...turned(cap, off),
    ...(clip === null
      ? []
      : box(
          plus(
            plus(upTo(clip.from + off), scaled(up, half)),
            scaled(across, -clipped / 2),
          ),
          [
            scaled(along, clip.long * long),
            scaled(up, 0.14 * wide),
            scaled(across, clipped),
          ],
          room,
          'plastic',
          ink,
        )),
  ];
}
