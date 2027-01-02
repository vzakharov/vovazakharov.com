import type { Vec3 } from '@/cube/entities/world';

import {
  beamLight,
  brightDye,
  darker,
  deepDye,
  lampLight,
  metalDye,
  oneOf,
  paleDye,
  type TrainDice,
  woodDye,
} from './dice';
import type { Fitting } from './fitted';
import {
  crateBeside,
  DOORS_AT,
  END_AT,
  FLOOR_AT,
  foldsOf,
  LEFT_RIGHT,
  type Line,
  lofted,
  NOSE_AT,
  ROOF_AT,
  roofArch,
  roundedSkin,
  SIDE_AT,
  sideSkin,
  swept,
  WALL_THICK,
} from './frame';
import {
  driver,
  type Faces,
  floorLaid,
  headlamp,
  lampsTo,
  pole,
  signBoard,
  underneath,
} from './parts';
import { ball, crate, inner, outer, PANE, type Plate, tube } from './plates';
import { hole } from './sheet';
import { partitionAt, seatsAlong, seatSpans } from './solid';
import { endWall, faced, partition, walled, type Walling } from './walls';

const SPRING = 1.72;
/** Where its roof begins to fall to its face, and where the wall behind its cab is. */
const DOME = NOSE_AT - 0.7;
const CAB = 3.22;
const PITCH = 1.45;
const LAMPS_HIGH = 1.98;
/** How far from its middle its benches begin. */
const BENCH_AT = 0.77;

/** Its headlamps: how far up its face, how far right of its middle, and how wide. */
const FRONTS: Faces = [
  [
    [0.3, -0.72, 0.12],
    [0.3, 0.72, 0.12],
  ],
  [[0.35, 0, 0.2]],
  [
    [0.3, -0.85, 0.1],
    [0.3, -0.58, 0.1],
    [0.3, 0.58, 0.1],
    [0.3, 0.85, 0.1],
  ],
  [
    [0.36, -0.2, 0.13],
    [0.36, 0.2, 0.13],
  ],
];

/** The dome over its face: its roof falling and narrowing to where that is flat. */
const dome = (nose: number): Vec3[][] =>
  Array.from({ length: 11 }, (_, nth) => {
    const turn = (nth / 10) * (Math.PI / 2);
    const x = DOME + (NOSE_AT - DOME) * Math.sin(turn);
    const past = Math.max(x - (NOSE_AT - nose), 0);
    const half = SIDE_AT - nose + Math.sqrt(Math.max(nose ** 2 - past ** 2, 0));
    const top =
      SPRING + (ROOF_AT - SPRING) * Math.max(Math.cos(turn), 0) ** 0.75;
    return roofArch(half, SPRING, top, 2.6).map(([y, z]): Vec3 => [x, y, z]);
  });

/** A bench along one side from `from` to `to`, and the wood behind it. */
const benches = (
  dice: TrainDice,
  spans: ReadonlyArray<readonly [number, number]>,
): Plate[] => {
  const seat = inner('fabric', darker(brightDye(dice), 0.8));
  const wood = inner('wood', woodDye(dice));
  return LEFT_RIGHT.flatMap((side) =>
    spans.flatMap(([from, to]) => [
      ...crateBeside(
        side,
        seat,
        [from, 0.36, BENCH_AT],
        [to, 0.47, SIDE_AT - 0.07],
      ),
      ...crateBeside(side, seat, [from, 0.5, 1.17], [to, 0.9, SIDE_AT - 0.07]),
      ...crateBeside(
        side,
        wood,
        [from, FLOOR_AT, 0.89],
        [to - 0.05, 0.35, SIDE_AT - 0.07],
      ),
    ]),
  );
};

/** What its cab is made of ahead of its last door. */
function cab(
  dice: TrainDice,
  walling: Walling,
  nose: number,
  under: Line,
): Plate[] {
  const brass = outer('metal', metalDye(dice));
  const wood = inner('wood', woodDye(dice));
  const flatHalf = SIDE_AT - nose;
  const panes =
    dice.panes === 0
      ? [
          hole(-0.58, 0.56, [0.9, 1.53], walling.rounding),
          hole(0, 0.4, [0.9, 1.53], walling.rounding),
          hole(0.58, 0.56, [0.9, 1.53], walling.rounding),
        ]
      : [
          hole(-0.455, 0.81, [0.85, 1.53], walling.rounding),
          hole(0.455, 0.81, [0.85, 1.53], walling.rounding),
        ];
  // A face too narrow for them has them closer together.
  const fit = Math.min(1, (flatHalf - 0.03) / 0.88);
  return [
    ...faced(
      walling,
      flatHalf,
      panes.map(({ from, to, rounding }) => ({
        from: [from[0] * fit, from[1]],
        to: [to[0] * fit, to[1]],
        rounding,
      })),
    ),
    ...lofted(outer('metal', 0x56_54_50), dome(nose)),
    ...crate(
      outer('plastic', deepDye(dice)),
      [NOSE_AT - 0.04, 1.585, -0.62],
      [NOSE_AT + 0.03, 1.775, 0.62],
    ),
    signBoard(0.034, [1.16, 1.605, 1.755]),
    ...oneOf(FRONTS, dice.face).flatMap((lamp) =>
      headlamp(brass, outer('glass', 0, 'beam'), lamp),
    ),
    ...crate(
      outer('metal', 0x2d_2c_2b),
      [NOSE_AT, -0.42, -0.9],
      [NOSE_AT + 0.16, -0.27, 0.9],
    ),
    ...partition(
      wood,
      PANE,
      CAB,
      [under, SPRING],
      hole(0, 0.5, [0.95, 1.6], 0.05),
    ),
    ...crate(wood, [4.66, FLOOR_AT, -0.05], [4.88, 0.8, 0.9]),
    ...crate(
      inner('fabric', 0x33_2a_24),
      [3.9, FLOOR_AT, 0.32],
      [4.38, 0.56, 0.82],
    ),
    // What is over its cab, as seen up through its windows.
    ...crate(
      wood,
      [CAB, SPRING - 0.02, 0.1 - SIDE_AT],
      [DOME, SPRING, SIDE_AT - 0.1],
    ),
    ...driver(
      [4.14, FLOOR_AT, 0.56],
      0,
      {
        arms: [
          { armSwing: 0.7, splayed: 0.05, elbow: 0.5 },
          { armSwing: 0.5, splayed: 0.05, elbow: 0.7 },
        ],
        headTurn: 0.25,
        bowed: 0,
      },
      0.56,
    ),
  ];
}

/** The old stock: enamel in two colours under a dark roof, and brass, varnish and bulbs in it. */
export const oldStock: Fitting = (dice, doorWide) => {
  const nose = 0.15 + 0.45 * dice.waist;
  const rounding = oneOf([0.02, 0.08, 0.16], dice.bend);
  const body = outer('plastic', deepDye(dice));
  const brass = metalDye(dice);
  const cream = inner('plastic', 0xcb_bf_a2);
  const wood = inner('wood', woodDye(dice));
  const walling = (hasCab: boolean): Walling => ({
    skin: [
      [0.78, body],
      [0.815, outer('metal', brass)],
      [Infinity, outer('plastic', paleDye(dice))],
    ],
    lining: [
      [0.93, wood],
      [Infinity, cream],
    ],
    rims: outer('metal', brass),
    leaf: body,
    leafIn: wood,
    pane: PANE,
    windows: [
      hole(0.6, 1.02, [0.95, 1.58], rounding),
      hasCab
        ? hole(3.76, 0.72, [0.95, 1.58], rounding)
        : hole(4.05, 1.02, [0.95, 1.58], rounding),
    ],
    doorPane: [0.4, 0.95, 1.6],
    doorSpan: doorWide,
    rounding,
    springsAt: SPRING,
    sidesTo: hasCab ? NOSE_AT - nose + (nose * Math.PI) / 2 : END_AT,
    skinOf: hasCab ? (side) => roundedSkin(side, nose) : sideSkin,
    folds: hasCab ? foldsOf(nose) : [],
  });
  const roof = roofArch(SIDE_AT, SPRING, ROOF_AT, 2.6);
  const under = roofArch(
    SIDE_AT - WALL_THICK,
    SPRING,
    ROOF_AT - WALL_THICK,
    2.6,
  );
  const way = doorWide / 2 + 0.07;
  return {
    half: (hasCab) => {
      const walls = walling(hasCab);
      const within = hasCab ? CAB : END_AT;
      const floorEnd = hasCab ? NOSE_AT - 0.1 - nose * 0.6 : END_AT;
      return [
        ...walled(walls),
        ...swept(outer('metal', 0x56_54_50), roof, [0, hasCab ? DOME : END_AT]),
        ...swept(cream, under, [0, within], true),
        ...underneath(floorEnd - 0.05),
        ...floorLaid(inner('rubber', 0x49_35_2e), floorEnd),
        ...benches(dice, seatSpans(way, hasCab)),
        ...LEFT_RIGHT.flatMap((side) => [
          ...tube(
            inner('metal', brass),
            [
              [0, 1.86, side * 0.72],
              [within - 0.1, 1.86, side * 0.72],
            ],
            0.016,
          ),
          ...[-1, 1].flatMap((end) =>
            pole(
              inner('metal', brass),
              DOORS_AT + end * way,
              side * 0.86,
              LAMPS_HIGH,
            ),
          ),
        ]),
        ...lampsTo(PITCH, within - 0.3).flatMap((x) => [
          ...ball(inner('glass', 0, 'lamp'), [x, LAMPS_HIGH, 0], 0.085),
          ...tube(
            inner('metal', brass),
            [
              [x, 2.02, 0],
              [x, 2.06, 0],
            ],
            [0.13, 0.1],
            14,
          ),
        ]),
        ...(hasCab
          ? cab(dice, walls, nose, under)
          : endWall(body, cream, PANE, roof, SPRING)),
      ];
    },
    footing: 'wood',
    solid: (hasCab) => [
      ...seatsAlong(seatSpans(way, hasCab), BENCH_AT),
      ...(hasCab ? [partitionAt(CAB)] : []),
    ],
    lampRow: [PITCH, LAMPS_HIGH, 0, CAB - 0.3],
    lampGlow: lampLight(dice),
    lights: {
      spans: [
        [0.09, 1.11],
        [3.54, 4.56],
      ],
      band: [0.95, 1.58],
    },
    headlamps: {
      at: oneOf(FRONTS, dice.face).map(([up, right]) => [up, right]),
      shade: beamLight(dice),
    },
  };
};
