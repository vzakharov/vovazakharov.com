import { clamp, lerp } from '@/scene/shared/lib/ease';

import type { Quad, Room, Vec3 } from '@/cube/entities/world';

import {
  dabbed,
  type Dot,
  FISH_PENS,
  GROUND,
  type Patch,
  PEN_HALF,
  type Placing,
  shownAs,
  stretches,
  tube,
} from '../../drawing';
import { type Lace, laced, type Tied } from './lace';
import { type Leg, SHOES, type ShoeShape } from './shoe-shape';

/** A shoe whoever holds its lace: what water there is in it, and how its bow is. */
export type UnheldShoe = Tied & {
  /** How full it is, 0 to 1, as it was drawn. */
  filledUp: number;
  /** How much higher the water stands at the toe than at the heel, as a slope. */
  sloshes: number;
};

/** A shoe as it is kept. */
export type Shoe = UnheldShoe & Lace;

export const LACED_UP: Shoe = {
  filledUp: 1,
  sloshes: 0,
  tied: 1,
  pulled: null,
};

/** How much of a pane the water of a full shoe leaves bare. */
const BARE_TOP = 0.06;
/** How far off the skin of a shoe its panes and its eyelets are. */
const OFF_LEATHER = { pane: 1, eyelet: 2 };

/** Where the water stands in a shoe, so far right of the sheet: how far down it. */
function surfaceOf(
  { pane, ankle, ball }: ShoeShape,
  { filledUp: water, sloshes }: Shoe,
) {
  const top = Math.min(...pane.map((slit) => slit[1]));
  const bottom = Math.max(...pane.map((slit) => slit[2]));
  const level = lerp(bottom + 1, lerp(top, bottom, BARE_TOP), water);
  const middle = (ankle + ball) / 2;
  return (right: number): number =>
    water <= 0 ? bottom + 1 : level - sloshes * (middle - right);
}

/** What is seen of its inside between upper and sole, from either side: water, and above it bare paper. */
function panes(shape: ShoeShape, shoe: Shoe): Patch[] {
  const surface = surfaceOf(shape, shoe);
  const { pane, hull } = shape;
  const { pane: lifted } = OFF_LEATHER;
  return ([-1, 1] as const).flatMap((side) =>
    pane.slice(1).flatMap(([right, top, bottom], at): Patch[] => {
      const before = pane[at];
      if (before === undefined) return [];
      const [left, high, low] = before;
      const [a, b] = [
        clamp(surface(left), high, low),
        clamp(surface(right), top, bottom),
      ];
      return [
        ...(a - high + b - top > 0.3
          ? hull.spread(
              [
                [left, high],
                [left, a],
                [right, b],
                [right, top],
              ],
              side,
              [lifted, lifted],
              FISH_PENS.bare,
            )
          : []),
        ...(low - a + bottom - b > 0.3
          ? hull.spread(
              [
                [left, a],
                [left, low],
                [right, bottom],
                [right, b],
              ],
              side,
              [lifted, lifted],
              FISH_PENS.water,
            )
          : []),
      ];
    }),
  );
}

/** Half how long and how wide the hole is that a leg goes into a shoe by, and into how many faces it is cut. */
const HOLE = { long: 19, wide: 10.5, faces: 4 };

/** The hole its leg goes in by, with whatever is in the shoe seen down it. */
function hole({ hull, ankle }: ShoeShape, { filledUp: water }: Shoe): Patch[] {
  const at = (share: number): readonly [right: number, aside: number] => [
    ankle + 1 + HOLE.long * (2 * share - 1),
    HOLE.wide * Math.sqrt(Math.max(0, 1 - (2 * share - 1) ** 2)),
  ];
  const top = (right: number): number => {
    const { middle, high } = hull.cutAt(right);
    return middle - high - 0.8;
  };
  return Array.from({ length: HOLE.faces }, (_, nth): Patch => {
    const [left, narrow] = at(nth / HOLE.faces);
    const [right, wide] = at((nth + 1) / HOLE.faces);
    return {
      at: [
        [left, top(left), -narrow],
        [right, top(right), -wide],
        [right, top(right), wide],
        [left, top(left), narrow],
      ],
      pen: water > 0.15 ? FISH_PENS.water : FISH_PENS.within,
    };
  });
}

/** The eyelets of a shoe, on both sides of it. */
const eyeletsOf = ({ hull, eyelets }: ShoeShape): readonly Patch[] =>
  ([-1, 1] as const).flatMap((side) =>
    eyelets.flatMap((line) => {
      const [first] = line;
      const mark =
        line.length === 1 && first !== undefined
          ? dabbed(first, PEN_HALF)
          : line;
      return stretches(mark, PEN_HALF).map((corners) =>
        hull.laid(corners, side, OFF_LEATHER.eyelet, FISH_PENS.ink),
      );
    }),
  );
const EYELETS: Record<Leg, readonly Patch[]> = {
  front: eyeletsOf(SHOES.front),
  back: eyeletsOf(SHOES.back),
};

/** A shoe with its bow, wherever `place` has the drawing of it. */
export function shoeOf(
  room: Room,
  leg: Leg,
  shoe: Shoe,
  place: Placing,
): Quad[] {
  const shape = SHOES[leg];
  const patches = [
    ...panes(shape, shoe),
    ...hole(shape, shoe),
    ...EYELETS[leg],
  ];
  return [
    ...shape.hull.skinned(room, place, FISH_PENS.blue),
    ...shownAs(room, patches, place),
    ...laced(room, shape, shoe, place),
  ];
}

/** Its bare foot, for which the blue pen went on a little: how far ahead of its ankle and how high each bend of it is. */
const FOOT: readonly Dot[] = [
  [0, 30],
  [-3, 14],
  [6, 8.5],
  [30, 8],
  [50, 7],
];
const TOES = [-14, -1, 13] as const;

/** One of its feet out of its shoe, its toes spread by so much, 0 to 1. */
export function footOf(
  room: Room,
  leg: Leg,
  spread: number,
  place: Placing,
): Quad[] {
  const { ankle } = SHOES[leg];
  const on = ([ahead, up]: Dot, aside: number): Vec3 => [
    ankle - ahead,
    GROUND - up,
    aside,
  ];
  const drawn = { pen: FISH_PENS.blue, flats: 7 };
  return [
    ...tube(
      room,
      FOOT.map((dot) => on(dot, 0)),
      { ...drawn, half: (at) => lerp(8.5, 7, at / FOOT.length) },
      place,
    ),
    ...TOES.flatMap((aside, nth) =>
      tube(
        room,
        [
          on([44, 6.5], aside * 0.3),
          on(
            [
              62 - 3 * Math.abs(nth - 1),
              5 + 9 * spread * (nth === 1 ? 1 : 0.5),
            ],
            aside * (0.6 + 0.7 * spread),
          ),
        ],
        { ...drawn, flats: 6, half: () => 4.3 },
        place,
      ),
    ),
  ];
}
