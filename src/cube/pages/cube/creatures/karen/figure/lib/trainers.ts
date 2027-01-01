import {
  cross,
  minus,
  plus,
  type Quad,
  type Stuff,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import { HER_INK } from '../config/ink';
import { type Flat, lineOf, thinned } from './pens';
import {
  ANKLES,
  type Bearing,
  footMoving,
  type Side,
  type WithFoot,
} from './pose';
import {
  type Drafting,
  flat,
  type Moving,
  penned,
  type Spot,
  spotCarried,
} from './surface';

/** How far the side of a trainer is from its middle, and how thick the pen of its outline was. */
export const TRAINER_DEEP = 54;
const OUTLINE = 27;

/** How far the bare paper of a side is sunk between the lines round it. */
const SUNK = 6;

/** What is in a trainer is paper nobody coloured in: pairs of points from its heel to its toe, the one over the other. */
type Bare = ReadonlyArray<readonly [over: Flat, under: Flat]>;

const BARE: Readonly<Record<Side, Bare>> = {
  left: [
    [
      [488, 1436],
      [503, 1521],
    ],
    [
      [440, 1446],
      [452, 1550],
    ],
    [
      [380, 1452],
      [398, 1580],
    ],
    [
      [324, 1472],
      [352, 1604],
    ],
    [
      [283, 1508],
      [312, 1634],
    ],
    [
      [246, 1566],
      [268, 1662],
    ],
    [
      [230, 1596],
      [236, 1672],
    ],
    [
      [214, 1632],
      [216, 1660],
    ],
  ],
  right: [
    [
      [714, 1444],
      [716, 1485],
    ],
    [
      [750, 1440],
      [744, 1538],
    ],
    [
      [820, 1430],
      [822, 1553],
    ],
    [
      [880, 1418],
      [886, 1546],
    ],
    [
      [935, 1452],
      [945, 1532],
    ],
    [
      [985, 1456],
      [990, 1508],
    ],
    [
      [1016, 1462],
      [1018, 1472],
    ],
  ],
};

/** The lines round each trainer: the left one's end where the sheet did. */
const OUTLINES: Readonly<Record<Side, ReadonlyArray<readonly Flat[]>>> = {
  left: [thinned(lineOf('left-heel'), 24), thinned(lineOf('left-toe'), 24)],
  right: [thinned(lineOf('right-shoe'), 24)],
};

const TICKS: Readonly<Record<Side, readonly Flat[]>> = {
  left: thinned(lineOf('left-tick'), 18),
  right: thinned(lineOf('right-tick'), 18),
};

/** A flat face of a trainer, as the foot has it. */
type Facing = (
  corners: readonly [Vec3, Vec3, Vec3, Vec3],
  out: Vec3,
  stuff: Stuff,
) => Quad;

function facingOf(drafting: Drafting, side: Side, moving: Moving): Facing {
  const still = moving([0, 0, 0]);
  return ([a, b, c, d], out, stuff) =>
    flat(
      drafting,
      [moving(a), moving(b), moving(c), moving(d)],
      { out: minus(moving(out), still), drawn: ANKLES[side] },
      stuff,
    );
}

/** One stretch of an outline, as deep as the trainer is and as thick as the pen: closed where the line begins, and where it ends. */
function banded(
  facing: Facing,
  [from, to]: readonly [Flat, Flat],
  { isFirst, isLast }: Readonly<Record<'isFirst' | 'isLast', boolean>>,
): Quad[] {
  const along = unit([to[0] - from[0], to[1] - from[1], 0]);
  const aside = unit(cross(along, [0, 0, 1]));
  const corner = ([x, y]: Flat, on: number, off: number, out: number): Vec3 =>
    plus(
      [x, y, out * (TRAINER_DEEP + 2)],
      plus(
        times(along, on * OUTLINE * 0.25),
        times(aside, (off * OUTLINE) / 2),
      ),
    );
  const face = (off: number) =>
    facing(
      [
        corner(from, -1, off, -1),
        corner(to, 1, off, -1),
        corner(to, 1, off, 1),
        corner(from, -1, off, 1),
      ],
      times(aside, off),
      HER_INK.shoe,
    );
  const edge = (out: number) =>
    facing(
      [
        corner(from, -1, -1, out),
        corner(to, 1, -1, out),
        corner(to, 1, 1, out),
        corner(from, -1, 1, out),
      ],
      [0, 0, out],
      HER_INK.shoe,
    );
  const end = (at: Flat, on: number) =>
    facing(
      [
        corner(at, on, -1, -1),
        corner(at, on, 1, -1),
        corner(at, on, 1, 1),
        corner(at, on, -1, 1),
      ],
      times(along, on),
      HER_INK.shoe,
    );
  return [
    face(-1),
    face(1),
    edge(-1),
    edge(1),
    ...(isFirst ? [end(from, -1)] : []),
    ...(isLast ? [end(to, 1)] : []),
  ];
}

/** The bare paper of a trainer: both its sides, and what closes it where its outline does not. */
function paperOf(facing: Facing, bare: Bare): Quad[] {
  const deep = TRAINER_DEEP - SUNK;
  const at = ([x, y]: Flat, out: number): Vec3 => [x, y, out * deep];
  const sides = [1, -1].flatMap((out) =>
    bare.slice(1).flatMap(([over, under], i) => {
      const [back, low] = bare[i] ?? [over, under];
      return facing(
        [at(back, out), at(over, out), at(under, out), at(low, out)],
        [0, 0, out],
        HER_INK.bare,
      );
    }),
  );
  const round = [
    ...bare.map(([over]) => over),
    ...bare.map(([, under]) => under).toReversed(),
  ];
  const rim = round.map((to, i) => {
    const from = round.at(i - 1) ?? to;
    return facing(
      [at(from, -1), at(to, -1), at(to, 1), at(from, 1)],
      unit([to[1] - from[1], from[0] - to[0], 0]),
      HER_INK.bare,
    );
  });
  return [...sides, ...rim];
}

/** One of her trainers: an outline nobody coloured in, and the tick on both its sides. */
export function trainer(drafting: Drafting, pose: Bearing, side: Side): Quad[] {
  const moving = footMoving(pose, side);
  const facing = facingOf(drafting, side, moving);
  const bands = OUTLINES[side].flatMap((line) =>
    line.slice(1).flatMap((to, i) =>
      banded(facing, [line[i] ?? to, to], {
        isFirst: i === 0,
        isLast: i === line.length - 2,
      }),
    ),
  );
  const ticks = [1, -1].flatMap((out) =>
    penned(
      drafting,
      TICKS[side].map(([x, y]) =>
        spotCarried(
          {
            at: [x, y, out * (TRAINER_DEEP - SUNK + 3)],
            out: [0, 0, out],
            drawn: ANKLES[side],
          },
          moving,
        ),
      ),
      OUTLINE,
      HER_INK.tick,
    ),
  );
  return [...bands, ...paperOf(facing, BARE[side]), ...ticks];
}

type TickLeftParams = WithFoot & { wallOff: number };

/** The tick a trainer leaves on a wall `wallOff` pixels before her that it is flat against, in the ink of its own. */
export function tickLeft(
  drafting: Drafting,
  pose: Bearing,
  { foot, wallOff }: TickLeftParams,
): Quad[] {
  const moving = footMoving(pose, foot);
  const spots = TICKS[foot].map(([x, y]): Spot => {
    const [across, down] = moving([x, y, TRAINER_DEEP]);
    return {
      at: [across, down, wallOff],
      out: [0, 0, -1],
      drawn: ANKLES[foot],
    };
  });
  return penned(drafting, spots, OUTLINE, HER_INK.tickLeft);
}
