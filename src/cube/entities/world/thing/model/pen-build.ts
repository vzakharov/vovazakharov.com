import type { PenKind } from '@/cube/shared/backend-protocol';
import { colourBetween, hex, toHex } from '@/cube/shared/lib/colour';
import type { Surface } from '@/cube/shared/lib/surface';

import type { Lofted } from '../../hand';

/**
 * What each kind of pen is held by: its `long` and its `wide`, in room sides of
 * the floor it lies on, and how far along it, 0 to 1 from its tail, its cap
 * begins, null where it has none and draws as it is. They are to one another as
 * real ones are: on floor 1 a ballpoint is 15 cm by 12 mm, as stout beside a
 * real one as a matchbox is there.
 */
export const PEN_SHAPES: Record<
  PenKind,
  { long: number; wide: number; capFrom: number | null }
> = {
  ballpoint: { long: 0.03, wide: 0.0024, capFrom: 0.62 },
  marker: { long: 0.028, wide: 0.0038, capFrom: 0.64 },
  pencil: { long: 0.034, wide: 0.0016, capFrom: null },
  crayon: { long: 0.019, wide: 0.0026, capFrom: null },
  lipstick: { long: 0.0164, wide: 0.0042, capFrom: 0.42 },
};

/**
 * Where a ring of a pen is, of the way from its tail to its point or its cap's
 * end, how stout, of its thickness, and how far along it each step from the
 * ring's middle to its top takes one, in such steps: none where it is square on.
 */
type Cut = readonly [along: number, stout: number, slant?: number];

/**
 * A part of a pen, turned about its length: through its `cuts`, of what its
 * `ink` makes it, its sides flat ones where it `isFaceted`. Each cut is farther
 * along than the last, if only by a hair: a loft cannot tell the inside of a
 * flat end from its outside.
 */
export type Part = {
  cuts: readonly Cut[];
  lofted: (ink: number) => Lofted;
  isFaceted?: boolean;
};

/** What a pen is put together of: what is always in sight, its cap, and what that covers. */
type Build = {
  barrel: readonly Part[];
  cap: readonly Part[];
  tip: readonly Part[];
  /** The clip down the cap's side, from where on it and how long, of the pen's length. */
  clip: { from: number; long: number } | null;
};

/** The colour a part has in a pen of `ink`. */
type Paint = (ink: number) => number;

const inInk: Paint = (ink) => ink;

const always =
  (paint: number): Paint =>
  () =>
    paint;

/** The ink let down with white, as the paper round a crayon is. */
const pale: Paint = (ink) => toHex(colourBetween(hex(ink), [1, 1, 1], 0.5));

const round = (
  sides: number,
  surface: Surface,
  paint: Paint,
  cuts: readonly Cut[],
): Part => ({
  cuts,
  lofted: (ink) => ({ surface, paint: paint(ink), sides }),
});

export const PEN_BUILDS: Record<PenKind, Build> = {
  // A pale barrel, and in the ink's colour its cap and the plug at its tail.
  ballpoint: {
    barrel: [
      round(8, 'plastic', inInk, [
        [0, 0.02],
        [0.002, 0.62],
        [0.04, 0.62],
      ]),
      round(8, 'plastic', always(0xec_e8_dc), [
        [0.04, 0.78],
        [0.62, 0.78],
      ]),
    ],
    cap: [
      round(8, 'plastic', inInk, [
        [0.62, 0.7],
        [0.622, 1],
        [0.95, 0.94],
        [0.998, 0.6],
        [1, 0.02],
      ]),
    ],
    tip: [
      round(8, 'plastic', always(0xb8_ae_90), [
        [0.62, 0.78],
        [0.622, 0.62],
        [0.7, 0.56],
        [0.84, 0.16],
      ]),
      round(8, 'plastic', inInk, [
        [0.84, 0.16],
        [0.86, 0.1],
        [0.862, 0.02],
      ]),
    ],
    clip: { from: 0.68, long: 0.28 },
  },
  // Stout, a band of its ink round a grey barrel, its cap blunt; and under
  // that a stub of felt.
  marker: {
    barrel: [
      round(12, 'plastic', inInk, [
        [0, 0.02],
        [0.002, 0.8],
        [0.02, 0.9],
        [0.08, 0.9],
      ]),
      round(12, 'plastic', always(0x3a_3a_3e), [
        [0.08, 0.92],
        [0.64, 0.92],
      ]),
      round(12, 'paper', inInk, [
        [0.3, 0.94],
        [0.54, 0.94],
      ]),
    ],
    cap: [
      round(12, 'plastic', inInk, [
        [0.64, 0.8],
        [0.642, 1],
        [0.96, 1],
        [0.998, 0.84],
        [1, 0.02],
      ]),
    ],
    tip: [
      round(12, 'plastic', always(0x3a_3a_3e), [
        [0.64, 0.92],
        [0.642, 0.74],
        [0.72, 0.7],
        [0.78, 0.44],
        [0.782, 0.3],
      ]),
      round(8, 'fabric', inInk, [
        [0.78, 0.3],
        [0.88, 0.28],
        [0.91, 0.14],
        [0.912, 0.02],
      ]),
    ],
    clip: null,
  },
  // Six flat sides in its lead's colour, an eraser in a band of brass at its
  // tail, and a cone of bare wood with the lead at its end.
  pencil: {
    barrel: [
      round(8, 'rubber', always(0xd8_80_78), [
        [0, 0.02],
        [0.002, 0.74],
        [0.01, 0.88],
        [0.05, 0.88],
      ]),
      round(8, 'metal', always(0xc8_a8_50), [
        [0.05, 0.8],
        [0.052, 0.96],
        [0.1, 0.96],
        [0.102, 0.8],
      ]),
      {
        ...round(6, 'plastic', inInk, [
          [0.1, 0.8],
          [0.102, 1],
          [0.87, 1],
        ]),
        isFaceted: true,
      },
      round(8, 'wood', always(0xe6_c0_8a), [
        [0.87, 0.94],
        [0.97, 0.26],
      ]),
      round(8, 'plastic', inInk, [
        [0.97, 0.26],
        [0.998, 0.06],
        [1, 0.02],
      ]),
    ],
    cap: [],
    tip: [],
    clip: null,
  },
  // Wax in a sleeve of paper paler than it, with a band at either end of that.
  crayon: {
    barrel: [
      round(10, 'plastic', inInk, [
        [0, 0.02],
        [0.002, 0.84],
        [0.05, 0.86],
      ]),
      round(10, 'paper', pale, [
        [0.05, 0.8],
        [0.052, 0.96],
        [0.74, 0.96],
        [0.742, 0.8],
      ]),
      ...[0.09, 0.65].map((from) =>
        round(10, 'paper', inInk, [
          [from, 0.96],
          [from + 0.002, 1],
          [from + 0.048, 1],
          [from + 0.05, 0.96],
        ]),
      ),
      round(10, 'plastic', inInk, [
        [0.74, 0.86],
        [0.8, 0.84],
        [0.97, 0.36],
        [0.998, 0.26],
        [1, 0.02],
      ]),
    ],
    cap: [],
    tip: [],
    clip: null,
  },
  // A brass case, a black ring round its waist, and its cap in its shade; under
  // that the sleeve the stick winds up out of, and the stick, worn to a slant.
  lipstick: {
    barrel: [
      round(14, 'metal', always(0xa0_78_38), [
        [0, 0.02],
        [0.002, 0.86],
        [0.02, 0.94],
        [0.36, 0.94],
      ]),
      round(14, 'plastic', always(0x26_20_24), [
        [0.36, 0.9],
        [0.362, 0.98],
        [0.418, 0.98],
        [0.42, 0.9],
      ]),
    ],
    cap: [
      round(14, 'plastic', inInk, [
        [0.42, 0.8],
        [0.422, 1],
        [0.95, 1],
        [0.996, 0.88],
        [1, 0.02],
      ]),
    ],
    tip: [
      round(14, 'metal', always(0x94_90_88), [
        [0.42, 0.9],
        [0.422, 0.78],
        [0.6, 0.78],
        [0.602, 0.66],
      ]),
      round(14, 'plastic', inInk, [
        [0.6, 0.62],
        [0.8, 0.62, 1.1],
        [0.83, 0.52, 1.1],
        [0.84, 0.3, 1.1],
        [0.842, 0.02, 1.1],
      ]),
    ],
    clip: null,
  },
};
