import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import {
  blended,
  type Quad,
  type Room,
  type Vec3,
} from '@/cube/entities/world';

import { FISH_PENS, GROUND, type Placing, tube } from '../../drawing';
import type { ShoeShape } from './shoe-shape';

/** How a bow is: 1 as it was drawn, 0 lying loose over the shoe and on the floor either side of it. */
export type Tied = { tied: number };

/** How a lace is: in its bow or out of it, and who has hold of it. */
export type Lace = Tied & {
  /** The end of it in somebody's mouth: where that is, in the shoe's own drawing, and how far it is drawn there, 0 to 1. */
  pulled: { to: Vec3; share: number } | null;
};

/** Half how thick a lace is, and how far off its shoe it lies. */
const HALF = 2.5;
const LIES = 3.2;

/** How far to its own side a loop of a bow leans for every unit that it stands up, the first loop to the left. */
const LEANS = 0.55;

/** Ahead of its knot, and aside, where a loose lace goes on the floor to the left of its shoe; on the right it is the same, turned. */
const ON_FLOOR: ReadonlyArray<readonly [ahead: number, aside: number]> = [
  [42, 104],
  [20, 92],
  [8, 74],
  [22, 58],
  [14, 42],
  [0, 33],
];

/** A bow as it was drawn, over the shoe it is on: what of it is above the upper stands up off it. */
function bowed({ hull, bow, endsFrom }: ShoeShape): Vec3[] {
  // Between its loops a bow comes down to its knot.
  const begins = Math.ceil(0.25 * endsFrom);
  const amid = bow.slice(begins, 0.75 * endsFrom);
  const knot = Math.max(...amid.map(([, down]) => down));
  const half = begins + amid.findIndex(([, down]) => down === knot);
  return bow.map(([right, down], at): Vec3 => {
    const { middle, high } = hull.cutAt(right);
    const above = Math.max(0, middle - high - down);
    const [x, y, z] = hull.on([right, down], -1, LIES);
    return above === 0
      ? [x, y, z]
      : [x, down - LIES, z + (at < half ? -LEANS : LEANS) * above];
  });
}

/** The same lace with no bow in it, from its one end on the floor over the shoe to the other. */
function loosened({ hull, bow }: ShoeShape): Vec3[] {
  const knot = bow[0]?.[0] ?? 0;
  const { middle, high, wide } = hull.cutAt(knot);
  const lying = (side: -1 | 1) =>
    ON_FLOOR.map(
      ([ahead, aside]): Vec3 => [
        knot - ahead * (side < 0 ? 1 : -0.6),
        GROUND - HALF,
        side * aside,
      ],
    );
  const way: Vec3[] = [
    ...lying(-1),
    [knot, middle, -wide - LIES],
    [knot, middle - high - LIES, -wide * 0.45],
    [knot, middle - high - LIES, wide * 0.45],
    [knot, middle, wide + LIES],
    ...lying(1).toReversed(),
  ];
  return bow.map((_, at): Vec3 => {
    const gone = (at / (bow.length - 1)) * (way.length - 1);
    const from = Math.min(Math.floor(gone), way.length - 2);
    const [a, b] = [way[from], way[from + 1]];
    if (a === undefined || b === undefined) throw new Error('No such lace');
    return blended(a, b, gone - from);
  });
}

/** `line` with its corners taken off, which makes two points of every one but the ends. */
const cornersOff = (line: readonly Vec3[]): Vec3[] =>
  line.flatMap((point, at): Vec3[] => {
    const [before, after] = [line[at - 1], line[at + 1]];
    if (before === undefined || after === undefined) return [point, point];
    return [blended(point, before, 0.25), blended(point, after, 0.25)];
  });

const madeOnce = <T>(make: (shape: ShoeShape) => T) => {
  const made = new WeakMap<ShoeShape, T>();
  return (shape: ShoeShape): T => {
    const known = made.get(shape) ?? make(shape);
    made.set(shape, known);
    return known;
  };
};
const bowOf = madeOnce((shape) => cornersOff(bowed(shape)));
const loosenedOf = madeOnce((shape) => cornersOff(loosened(shape)));

/** The lace of a shoe, as it is now. */
export function laced(
  room: Room,
  shape: ShoeShape,
  { tied, pulled }: Lace,
  place: Placing,
): Quad[] {
  const [bow, loose] = [bowOf(shape), loosenedOf(shape)];
  const last = bow.length - 1;
  const endsFrom = 2 * shape.endsFrom;
  const line = bow.map((dot, at): Vec3 => {
    const lying = loose[at] ?? dot;
    // The bow slips from its loose end on.
    const slips = smooth(clamp01(1.5 * (1 - tied) - 0.5 * (1 - at / last)));
    const [x, y, z] = blended(dot, lying, slips);
    const arch = 26 * slips * (1 - slips);
    return [x, Math.min(y - arch, GROUND - HALF), z];
  });
  const knot = line[endsFrom];
  const drawnOut =
    pulled === null || pulled.share <= 0 || knot === undefined
      ? line
      : line.map((dot, at) =>
          at <= endsFrom
            ? dot
            : blended(
                dot,
                blended(knot, pulled.to, (at - endsFrom) / (last - endsFrom)),
                pulled.share,
              ),
        );
  return tube(
    room,
    drawnOut,
    {
      pen: FISH_PENS.ink,
      flats: 4,
      half: (at) => lerp(HALF, 2.2, at / last),
    },
    place,
  );
}
