import { pick } from '@/kernel/shared/lib/collections';

import { clamp01, lerp } from '@/scene/shared/lib/ease';

import {
  blended,
  type Quad,
  type Room,
  type Vec3,
} from '@/cube/entities/world';

import {
  along,
  dense,
  type Dot,
  FISH_PENS,
  type Line,
  lineDrawn,
  type Patch,
  PEN_HALF,
  type Placing,
  shownAs,
  type Side,
  stretches,
  turnedOut,
} from '../../drawing';
import { type Face, faced, OFF_SKIN } from './face';
import { backAt, FLANK } from './flank';

/** How its fin stands: laid back along it from 0 to 1, and how far its points are blown aside. */
export type Fin = { laid: number; swept: number };

/** How far its gills stand open, 0 as they were drawn to 1. */
export type Gills = { flared: number };

/** Each gill by its rows, `down` the sheet and from one edge of it to the other: violet left showing between the red. */
const GILLS: ReadonlyArray<
  ReadonlyArray<readonly [down: number, from: number, to: number]>
> = [
  [
    [501, 209, 215],
    [509, 212, 240],
    [531, 219, 249],
    [553, 228, 254],
    [575, 237, 257],
    [594, 241, 257],
  ],
  [
    [615, 246, 251],
    [624, 246, 250],
  ],
  [
    [508, 264, 270],
    [522, 272, 282],
    [538, 279, 291],
    [553, 283, 295],
    [566, 284, 293],
    [576, 284, 287],
  ],
  [
    [531, 308, 320],
    [539, 311, 318],
    [548, 313, 316],
    [556, 313, 315],
    [564, 311, 317],
  ],
];

/** Bare paper the red missed, along its tail. */
const MISSED: ReadonlyArray<readonly [Dot, Dot, Dot, Dot]> = [
  [
    [543, 552],
    [546, 553],
    [547, 558],
    [545, 558],
  ],
  [
    [538, 585],
    [548, 589],
    [560, 597],
    [549, 593],
  ],
  [
    [339, 580],
    [347, 575],
    [349, 578],
    [341, 582],
  ],
];

/** Where the marker went over the red twice, along which it is darker. */
const TWICE: readonly Line[] = (
  [
    ['outline', 1.4],
    ['scribble-1', 5],
    ['scribble-2', 2],
    ['scribble-3', 2.5],
    ['scribble-4', 4.5],
    ['scribble-5', 6.5],
    ['scribble-6', 6.5],
  ] as const
).map(([name, within]) => dense(lineDrawn(name, within), 34));

const TAIL_MARKS = (['tail-mark-1', 'tail-mark-2', 'tail-mark-3'] as const).map(
  (name) => lineDrawn(name, 0.8),
);

/** All that is on its skin but its face, which was drawn on one side alone. */
const ON_SKIN: readonly Patch[] = ([-1, 1] as const).flatMap((side) => [
  ...TWICE.flatMap((line) =>
    stretches(line, 0.9).map((corners) =>
      FLANK.laid(corners, side, OFF_SKIN.scribble, FISH_PENS.redTwice),
    ),
  ),
  ...MISSED.map((corners) =>
    FLANK.laid(corners, side, OFF_SKIN.gills, FISH_PENS.bare),
  ),
  ...TAIL_MARKS.flatMap((line) =>
    stretches(line, PEN_HALF).map((corners) =>
      FLANK.laid(corners, side, OFF_SKIN.ink, FISH_PENS.ink),
    ),
  ),
]);

/** Its gills, the edge towards the tail standing off it as they `flare`, 0 to 1. */
const gillsAt = (flare: number): Patch[] =>
  ([-1, 1] as const).flatMap((side) =>
    GILLS.flatMap((rows) =>
      rows.slice(1).flatMap(([down, from, to], at): Patch[] => {
        const above = rows[at];
        if (above === undefined) return [];
        const [up, left, right] = above;
        return FLANK.spread(
          [
            [left, up],
            [from, down],
            [to, down],
            [right, up],
          ],
          side,
          [OFF_SKIN.gills, OFF_SKIN.gills + 13 * flare],
          FISH_PENS.violet,
        );
      }),
    ),
  );

const [GILLS_SHUT, GILLS_OPEN] = [gillsAt(0), gillsAt(1)];

/** The same, told by how they are shut and open. */
const gilled = (flare: number): Patch[] =>
  GILLS_SHUT.map((shut, nth) => {
    const open = GILLS_OPEN[nth] ?? shut;
    const corner = (at: 0 | 1 | 2 | 3): Vec3 =>
      blended(shut.at[at], open.at[at], flare);
    return {
      at: [corner(0), corner(1), corner(2), corner(3)],
      ...pick(shut, 'pen'),
    };
  });

/** The top of its fin from its front foot to its back one: three round points, and the long one, which leans back. */
const FIN_TOP: readonly Dot[] = [
  [118, 464],
  [126, 449],
  [143, 430],
  [152, 411],
  [157, 395],
  [165, 391],
  [173, 397],
  [180, 411],
  [189, 419],
  [197, 408],
  [205, 403],
  [214, 408],
  [222, 420],
  [227, 425],
  [234, 413],
  [243, 408],
  [252, 411],
  [259, 416],
  [266, 410],
  [274, 395],
  [282, 381],
  [289, 375],
  [298, 384],
  [293, 400],
  [285, 428],
  [281, 450],
  [281, 470],
  [285, 484],
];
/** Where on its back each of them stands over: the long point leans out past the fin's own back foot. */
const footUnder = (right: number, at: number): number =>
  at < 20 ? right : lerp(281, 287, (at - 20) / (FIN_TOP.length - 21));

/** How high it goes, where nothing of it is over anything else of it. */
const CROWN_TOP = FIN_TOP.filter(([right], at) =>
  FIN_TOP.slice(0, at).every(([before]) => before < right),
);

const RAYS = (['ray-1', 'ray-2', 'ray-3', 'ray-4', 'ray-5'] as const).map(
  (name) => lineDrawn(name, 1),
);

/** How thick half the fin is at its foot, and along its edge, where its two sides meet. */
const FIN_THICK = { foot: 5, edge: 0.4 };

/** How high over its back a point of the fin is. */
const overBack = ([right, down]: Dot): number =>
  Math.max(0, backAt(right) + 2 - down);

/** How far the fin's two sides are apart there, each from the middle: the nearer its edge, the less. */
function finThickAt([right, down]: Dot): number {
  const under = Math.max(0, down - along(CROWN_TOP, right));
  const within = Math.min(right - 118, 287 - right, under) / 30;
  return lerp(FIN_THICK.edge, FIN_THICK.foot, clamp01(within));
}

/** Its fin, a sheet of violet on its back, with the five rays in it on both sides. */
function crowned({ laid, swept }: Fin): Patch[] {
  /** A point of the fin on one side of it: the higher, the farther back and aside. */
  const on = (dot: Dot, side: Side, lifted = 0): Vec3 => {
    const high = overBack(dot);
    return [
      dot[0] + 0.85 * laid * high,
      dot[1] + 0.62 * laid * high,
      side * (finThickAt(dot) + lifted) + swept * 34 * (high / 90) ** 1.6,
    ];
  };
  const spans = FIN_TOP.slice(1).flatMap((to, at) => {
    const from = FIN_TOP[at];
    if (from === undefined) return [];
    const [left, right] = [footUnder(from[0], at), footUnder(to[0], at + 1)];
    return [
      [[left, backAt(left) + 6], [right, backAt(right) + 6], to, from],
    ] as const;
  });
  return ([-1, 1] as const).flatMap((side) => [
    ...spans.map(([a, b, c, d]) =>
      turnedOut(
        {
          at: [on(a, side), on(b, side), on(c, side), on(d, side)],
          pen: FISH_PENS.violet,
        },
        side,
      ),
    ),
    ...RAYS.flatMap((ray) =>
      stretches(ray, PEN_HALF).map(([a, b, c, d]) =>
        turnedOut(
          {
            at: [
              on(a, side, 1),
              on(b, side, 1),
              on(c, side, 1),
              on(d, side, 1),
            ],
            pen: FISH_PENS.ink,
          },
          side,
        ),
      ),
    ),
  ]);
}

/** Its fin alone, wherever `place` has the drawing. */
export const finOf = (room: Room, fin: Fin, place: Placing): Quad[] =>
  shownAs(room, crowned(fin), place);

/** The fish without its fin and its legs, wherever `place` has the drawing. */
export const bodyOf = (
  room: Room,
  face: Face & Gills,
  place: Placing,
): Quad[] => [
  ...FLANK.skinned(room, place, FISH_PENS.red),
  ...shownAs(room, [...ON_SKIN, ...gilled(face.flared), ...faced(face)], place),
];
