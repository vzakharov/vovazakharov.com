import {
  beamLight,
  brightDye,
  deepDye,
  lampLight,
  oneOf,
  paleDye,
  type TrainDice,
  woodDye,
} from './dice';
import type { Fitting, Solid } from './fitted';
import {
  acrossAt,
  crateBeside,
  decked,
  DOORS_AT,
  END_AT,
  FLOOR_AT,
  LEFT_RIGHT,
  NOSE_AT,
  ROOF_AT,
  type Side,
  SIDE_AT,
  WALL_THICK,
} from './frame';
import { driver, floorLaid, lampsTo, signBoard, underneath } from './parts';
import {
  ball,
  type Coat,
  crate,
  discPlates,
  flatPlate,
  inner,
  outer,
  PANE,
  type Plate,
  tube,
} from './plates';
import { hole, rim, sheet } from './sheet';
import { blockAbout } from './solid';
import { endWall, faced, walled, type Walling } from './walls';

const SPRING = 1.98;
const CEILING = SPRING - 0.02;
const PITCH = 1.6;

const GREY = inner('metal', 0x7e_80_7d);
const DARK = inner('plastic', 0x26_26_28);
const SLAT = inner('plastic', 0xc4_c3_b5);
const ALUMINIUM = 0xba_ba_b6;

/** What is left down of the blinds of the window `wide` about `x`, `drop` of its height. */
const blinds = (
  side: Side,
  [x, wide]: readonly [number, number],
  [sill, head]: readonly [number, number],
  drop: number,
): Plate[] =>
  Array.from(
    { length: Math.floor((drop * (head - sill)) / 0.038) },
    (_, nth) => {
      const y = head - 0.03 - 0.038 * nth;
      const [from, to] = [Math.max(x - wide / 2, 0), x + wide / 2];
      const near = side * (SIDE_AT - 0.09);
      const far = side * (SIDE_AT - 0.066);
      const slat = (way: 1 | -1): Plate =>
        flatPlate(
          SLAT,
          [
            [from, y - 0.011, far],
            [to, y - 0.011, far],
            [to, y + 0.011, near],
            [from, y + 0.011, near],
          ],
          [0, way * 0.73, way * side * 0.68],
        );
      return [slat(1), slat(-1)];
    },
  ).flat();

/** A chair on its castors, its back behind it. */
const chair = (x: number, z: number, way: 1 | -1): Plate[] => [
  ...tube(
    DARK,
    [
      [x, 0.09, z],
      [x, 0.45, z],
    ],
    0.03,
  ),
  ...crate(DARK, [x - 0.25, 0.05, z - 0.03], [x + 0.25, 0.09, z + 0.03]),
  ...crate(DARK, [x - 0.03, 0.05, z - 0.25], [x + 0.03, 0.09, z + 0.25]),
  ...crate(DARK, [x - 0.22, 0.45, z - 0.22], [x + 0.22, 0.51, z + 0.22]),
  ...crate(DARK, [x - way * 0.24, 0.58, z - 0.2], [x - way * 0.28, 1, z + 0.2]),
];

/** A desk against one side, its screen on and its chair pulled up. */
const deskAt = (top: Coat, x: number, side: Side): Plate[] => [
  ...crateBeside(side, top, [x - 0.6, 0.7, 0.62], [x + 0.6, 0.735, 1.28]),
  ...[-0.58, 0.55].flatMap((leg) =>
    crateBeside(
      side,
      GREY,
      [x + leg, FLOOR_AT, 0.66],
      [x + leg + 0.03, 0.7, 1.26],
    ),
  ),
  ...crateBeside(side, DARK, [x - 0.24, 0.79, 1.16], [x + 0.24, 1.12, 1.21]),
  ...crateBeside(
    side,
    inner('screen', 0x9c_b0_c2),
    [x - 0.22, 0.81, 1.15],
    [x + 0.22, 1.1, 1.161],
  ),
  ...crateBeside(side, DARK, [x - 0.1, 0.735, 1.06], [x + 0.1, 0.75, 1.2]),
  ...crateBeside(side, SLAT, [x - 0.2, 0.735, 0.8], [x + 0.2, 0.755, 0.94]),
  ...chair(x + 0.1, side * 0.4, 1),
];

/** The same as whoever walks there has it: a desk, and a chair. */
const deskSolid = (x: number, side: Side): readonly Solid[] => [
  [
    [x - 0.6, side * 0.62],
    [x + 0.6, side * SIDE_AT],
  ],
  blockAbout(x + 0.1, side * 0.4, 0.22),
];

/** A desk lamp on its arm, lighting the way ahead. */
const deskLamp = (shade: Coat, z: number): Plate[] => {
  const metal = outer('metal', ALUMINIUM);
  const at = (ahead: number, up: number) =>
    [NOSE_AT + ahead, 0.35 + up, z] as const;
  const wide = [0.05, 0.115] as const;
  const reach = [at(0.34, 0.16), at(0.445, 0.082)] as const;
  return [
    ...crate(
      metal,
      [NOSE_AT, 0.27, z - 0.08],
      [NOSE_AT + 0.07, 0.36, z + 0.08],
    ),
    ...tube(metal, [at(0.03, 0), at(0.15, 0.26)], 0.012),
    ...tube(metal, [at(0.15, 0.26), at(0.34, 0.16)], 0.012),
    ...tube(shade, reach, wide, 14),
    ...tube(shade, reach, wide, 14, true),
    ...discPlates(shade, at(0.34, 0.16), [-0.8, 0.6, 0], 0.05, 0, 14),
    ...ball(outer('glass', 0, 'beam'), at(0.396, 0.118), 0.042),
  ];
};

/** A room's own wall for a face, and a desk behind it with somebody at work. */
function front(dice: TrainDice, walling: Walling, door: Coat): Plate[] {
  const metal = outer('metal', ALUMINIUM);
  const skin = acrossAt(NOSE_AT);
  const see = hole(0.42, 1.6, [0.8, 1.68]);
  const way = hole(-0.87, 0.74, [FLOOR_AT, 1.86]);
  const desk = inner('wood', woodDye(dice));
  return [
    ...faced(walling, SIDE_AT, [see], [way]),
    ...crate(metal, [NOSE_AT - 0.03, 0.8, 0.4], [NOSE_AT + 0.01, 1.68, 0.43]),
    ...sheet(skin, door, {
      u: [-1.24, -0.5],
      v: [FLOOR_AT, 1.86],
      raised: -0.012,
    }),
    ...sheet(skin, inner(door.surface, door.paint), {
      u: [-1.24, -0.5],
      v: [FLOOR_AT, 1.86],
      raised: -0.04,
      isLining: true,
    }),
    ...rim(skin, outer('plastic', 0x58_54_4c), way, {
      wide: 0.05,
      proud: 0.012,
    }),
    ...ball(metal, [NOSE_AT + 0.03, 0.92, -0.6], 0.04),
    signBoard(-0.006, [0.34, 1.5, 1.59], -0.87, 'driver'),
    signBoard(-0.024, [0.62, 0.83, 1], 0.1),
    ...[0.95, -0.87].flatMap((z) =>
      deskLamp(outer('plastic', brightDye(dice)), z),
    ),
    ...crate(desk, [4.28, 0.68, -0.35], [4.88, 0.715, 1.28]),
    ...crate(GREY, [4.32, FLOOR_AT, -0.33], [4.84, 0.68, -0.29]),
    ...crate(DARK, [4.7, 0.77, -0.3], [4.74, 1.06, 0.12]),
    ...crate(
      inner('screen', 0x9c_b0_c2),
      [4.69, 0.79, -0.28],
      [4.701, 1.04, 0.1],
    ),
    ...crate(SLAT, [4.38, 0.715, 0.3], [4.52, 0.735, 0.75]),
    ...chair(3.98, 0.5, 1),
    ...driver(
      [4, FLOOR_AT, 0.5],
      0,
      {
        arms: [
          { armSwing: 0.75, splayed: 0.05, elbow: 0.75 },
          { armSwing: 0.75, splayed: 0.05, elbow: 0.75 },
        ],
        headTurn: 0.12,
        bowed: 0,
      },
      0.51,
    ),
  ];
}

/** An office that has left: board, carpet tile, blinds, desks and a suspended ceiling. */
export const officeRoom: Fitting = (dice, doorWide) => {
  const metal = outer('metal', ALUMINIUM);
  const board = outer(
    'paper',
    oneOf([0xa2_9c_8b, paleDye(dice), 0x7d_87_82, 0xa2_9c_8b], dice.pale),
  );
  const door = oneOf(
    [outer('wood', woodDye(dice)), outer('plastic', deepDye(dice))],
    dice.panes,
  );
  const paper = inner(
    'paper',
    oneOf([0xa9_b4_a0, 0xb9_b1_9b, 0xa3_ad_b4, 0xb7_a6_a0], dice.pale),
  );
  const tile = inner('paper', 0xcd_cc_c4);
  const way = doorWide / 2;
  const windows = [
    [0, 1.5, 0.15 + 0.7 * dice.waist],
    [3.95, 1.1, 0.15 + 0.7 * dice.bright],
  ] as const;
  const walling = (hasCab: boolean): Walling => ({
    skin: [
      [0.1, outer('plastic', 0x58_54_4c)],
      [Infinity, board],
    ],
    lining: [[Infinity, paper]],
    rims: metal,
    leaf: door,
    leafIn: inner(door.surface, door.paint),
    pane: PANE,
    windows: windows.map(([x, wide]) => hole(x, wide, [0.85, 1.65])),
    doorPane: [0.28, 1.05, 1.6],
    doorSpan: doorWide,
    rounding: 0.002,
    springsAt: SPRING,
    sidesTo: hasCab ? NOSE_AT : END_AT,
  });
  return {
    half: (hasCab) => {
      const walls = walling(hasCab);
      const end = hasCab ? NOSE_AT : END_AT;
      const top = (half: number) =>
        [
          [0, half],
          [end, half],
        ] as const;
      return [
        ...walled(walls),
        ...crate(
          metal,
          [0, SPRING, -SIDE_AT - 0.015],
          [end + 0.015, ROOF_AT, SIDE_AT + 0.015],
        ),
        ...decked(tile, top(SIDE_AT - WALL_THICK), CEILING, -1),
        // The grid its tiles lie in.
        ...Array.from({ length: 8 }, (_, nth) =>
          crate(
            GREY,
            [0.6 * nth + 0.29, CEILING - 0.004, WALL_THICK - SIDE_AT],
            [0.6 * nth + 0.31, CEILING, SIDE_AT - WALL_THICK],
          ),
        ).flat(),
        ...[-0.9, -0.3, 0.3, 0.9].flatMap((z) =>
          crate(
            GREY,
            [0, CEILING - 0.004, z - 0.01],
            [end - WALL_THICK, CEILING, z + 0.01],
          ),
        ),
        ...lampsTo(PITCH, end).flatMap((x) =>
          crate(
            inner('glass', 0, 'lamp'),
            [x - 0.5, CEILING - 0.012, -0.27],
            [x + 0.5, CEILING, 0.27],
          ),
        ),
        ...underneath(),
        ...floorLaid(
          inner(
            'fabric',
            oneOf([0x42_50_60, 0x55_4a_40, 0x46_55_48], dice.metal),
          ),
          end,
        ),
        ...LEFT_RIGHT.flatMap((side) => [
          ...windows.flatMap(([x, wide, drop]) =>
            blinds(side, [x, wide], [0.85, 1.65], drop),
          ),
          ...ball(
            metal,
            [DOORS_AT - 0.08, 0.95, side * (SIDE_AT + 0.02)],
            0.035,
          ),
        ]),
        ...deskAt(inner('wood', woodDye(dice)), way + 0.3, 1),
        ...crate(GREY, [0.3, FLOOR_AT, -1.28], [0.75, 0.84, -0.83]),
        ...(hasCab
          ? front(dice, walls, door)
          : [
              ...deskAt(inner('wood', woodDye(dice)), 3.9, -1),
              ...endWall(board, paper, PANE, [], SPRING),
            ]),
      ];
    },
    footing: 'carpet',
    solid: (hasCab) => [
      ...deskSolid(way + 0.3, 1),
      [
        [0.3, -SIDE_AT],
        [0.75, -0.83],
      ],
      ...(hasCab
        ? [
            [
              [4.28, -0.35],
              [NOSE_AT, SIDE_AT],
            ] as const,
            blockAbout(3.98, 0.5, 0.24),
          ]
        : deskSolid(3.9, -1)),
    ],
    lampRow: [PITCH, CEILING, 0, NOSE_AT],
    lampGlow: lampLight(dice),
    lights: {
      spans: [
        [0, 0.75],
        [3.4, 4.5],
      ],
      band: [0.85, 1.65 - 0.5 * windows[0][2]],
    },
    headlamps: {
      at: [
        [0.45, 0.95],
        [0.45, -0.87],
      ],
      shade: beamLight(dice),
    },
  };
};
