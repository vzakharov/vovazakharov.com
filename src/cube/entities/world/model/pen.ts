import { cross3, scaled } from '@/gpu/shared/view';

import type { Inked, PenKind } from '@/cube/shared/backend-protocol';
import { hsl, luminance, toHex } from '@/cube/shared/lib/colour';

import type { Gifted } from './find';
import { loft, type Ring } from './loft';
import type { Drawn } from './matchbox';
import type { Lying, ThingAt } from './pose';
import { penPriceOf } from './price';
import { box, plus, type Quad } from './quad';
import type { Room } from './room';

/** A pen left lying for the taking. */
export type LyingPen = Lying & Inked & Gifted & { as: 'pen' };

/** 15 cm by 12 mm on floor 1, as stout beside a real one as a matchbox is there. */
const BALLPOINT = { long: 0.03, wide: 0.0024, capFrom: 0.62 };

/**
 * What each kind of pen is held by: its `long` and its `wide`, in room sides of
 * the floor it lies on, and how far along it, 0 to 1 from its tail, its cap
 * begins, null where it has none and draws as it is.
 */
export const PEN_SHAPES: Record<
  PenKind,
  { long: number; wide: number; capFrom: number | null }
> = {
  ballpoint: BALLPOINT,
  marker: BALLPOINT,
  pencil: BALLPOINT,
  crayon: BALLPOINT,
};

/** The blue ballpoint anyone has had, which is each player's first pen. */
export const FIRST_PEN: Inked = { kind: 'ballpoint', ink: 0x1c_2f_8f };

const BARREL = 0xec_e8_dc;
const STEEL = 0xb8_ae_90;

const FACETS = 8;

/** How saturated every ink is: a grey one would be no colour of anyone's own. */
const SATURATION = 0.82;

/** The light an ink gives back at its palest and at its darkest, 0 to 1: legible on paper, and not yet black. */
const [PALEST, DARKEST] = [0.18, 0.035];

/**
 * The ink of `hue`, in degrees, `depth` of the way from the palest to the
 * darkest: as light as any other of that depth, whatever its hue, so that a
 * yellow is as legible on paper as a blue.
 */
export function inkOf(hue: number, depth: number): number {
  const wanted = PALEST * (DARKEST / PALEST) ** depth;
  let [darker, lighter] = [0, 1];
  // To well under a step of a channel.
  for (let i = 0; i < 12; i += 1) {
    const middle = (darker + lighter) / 2;
    if (luminance(hsl(hue, SATURATION, middle)) < wanted) darker = middle;
    else lighter = middle;
  }
  return toHex(hsl(hue, SATURATION, darker));
}

/** What taking a pen costs, in whole cubles. */
export const chargeForPen = ({ room, isWelcome }: LyingPen): number =>
  isWelcome === true ? 0 : penPriceOf(room.n);

/** Where a ring of the pen is, of the way from its tail to its cap's end, and how stout, of its thickness. */
type Cut = readonly [along: number, stout: number];

const PLUG: readonly Cut[] = [
  [0, 0.02],
  [0, 0.62],
  [0.04, 0.62],
];
const BODY: readonly Cut[] = [
  [0.04, 0.78],
  [0.62, 0.78],
];
const CAP: readonly Cut[] = [
  [0.62, 0.7],
  [0.62, 1],
  [0.95, 0.94],
  [1, 0.6],
  [1, 0.02],
];
const TIP: readonly Cut[] = [
  [0.62, 0.62],
  [0.7, 0.56],
  [0.84, 0.16],
];
const BALL: readonly Cut[] = [
  [0.84, 0.16],
  [0.86, 0.1],
  [0.86, 0.02],
];

/** How far the cap comes off, of the pen's length: clear of the tip. */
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
 * A pen's quads in a frame where a room side is `side` long: a pale barrel, and
 * in its ink's colour its cap, the clip on it and the plug at its tail. The cap
 * comes off on along the pen, off the tip it covers.
 */
export function penQuads(
  { centred, lengthwise: along, faceward: up }: ThingAt,
  side: number,
  room: Room,
  { kind, ink }: Inked,
  { drawn }: Drawn = CAPPED,
): Quad[] {
  const across = cross3(along, up);
  const shape = PEN_SHAPES[kind];
  const [long, wide] = [shape.long * side, shape.wide * side];
  const half = wide / 2;
  const upTo = (share: number) =>
    plus(centred, scaled(along, (share - 0.5) * long));
  const part = (cuts: readonly Cut[], paint: number, on = 0): Quad[] =>
    loft(
      cuts.map(
        ([share, stout]): Ring => ({
          centre: upTo(share + on),
          wide: scaled(across, stout * half),
          thick: scaled(up, stout * half),
        }),
      ),
      room,
      { surface: 'plastic', paint, sides: FACETS },
    );
  const clipped = 0.3 * wide;
  const off = drawn * CAP_COMES;
  return [
    ...part(PLUG, ink),
    ...part(BODY, BARREL),
    ...(off === 0 ? [] : [...part(TIP, STEEL), ...part(BALL, ink)]),
    ...part(CAP, ink, off),
    ...box(
      plus(
        plus(upTo(0.68 + off), scaled(up, half)),
        scaled(across, -clipped / 2),
      ),
      [
        scaled(along, 0.28 * long),
        scaled(up, 0.14 * wide),
        scaled(across, clipped),
      ],
      room,
      'plastic',
      ink,
    ),
  ];
}
