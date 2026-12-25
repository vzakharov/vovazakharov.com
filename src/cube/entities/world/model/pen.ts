import { scaled } from '@/gpu/shared/view';

import type { Inked } from '@/cube/shared/backend-protocol';
import { hsl, luminance, toHex } from '@/cube/shared/lib/colour';

import type { Gifted } from './find';
import { loft, type Ring } from './loft';
import type { Lying } from './pose';
import { penPriceOf } from './price';
import { box, forward, plus, type Quad, UP } from './quad';

/** A pen left lying for the taking, and what it draws in. */
export type LyingPen = Lying & Inked & Gifted;

/**
 * A capped ballpoint, in room sides of the floor it lies on: 15 cm by 12 mm on
 * floor 1, as stout beside a real one as a matchbox is there.
 */
export const PEN_SIZE = { long: 0.03, wide: 0.0024 } as const;

/** The blue of the ballpoint anyone has had, which each player's first pen draws in. */
export const BALLPOINT_BLUE = 0x1c_2f_8f;

const BARREL = 0xec_e8_dc;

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

/** A pen's quads where it lies: a pale barrel, and in the ink's colour its cap, the clip on it and the plug at its tail. */
export function penQuads({ room, at, yaw, ink }: LyingPen): Quad[] {
  const [along, across] = [forward(yaw), forward(yaw + Math.PI / 2)];
  const half = PEN_SIZE.wide / 2;
  const middle = plus(at, scaled(UP, half));
  const upTo = (share: number) =>
    plus(middle, scaled(along, (share - 0.5) * PEN_SIZE.long));
  const part = (cuts: readonly Cut[], paint: number): Quad[] =>
    loft(
      cuts.map(
        ([share, stout]): Ring => ({
          centre: upTo(share),
          wide: scaled(across, stout * half),
          thick: scaled(UP, stout * half),
        }),
      ),
      room,
      { surface: 'plastic', paint, sides: FACETS },
    );
  const clipped = 0.3 * PEN_SIZE.wide;
  return [
    ...part(PLUG, ink),
    ...part(BODY, BARREL),
    ...part(CAP, ink),
    ...box(
      plus(plus(upTo(0.68), scaled(UP, half)), scaled(across, -clipped / 2)),
      [
        scaled(along, 0.28 * PEN_SIZE.long),
        scaled(UP, 0.14 * PEN_SIZE.wide),
        scaled(across, clipped),
      ],
      room,
      'plastic',
      ink,
    ),
  ];
}
