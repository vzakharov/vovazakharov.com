import type { Vec3 } from '@/cube/entities/world';

import {
  beamLight,
  brightDye,
  darker,
  deepDye,
  lampLight,
  oneOf,
  paleDye,
  type TrainDice,
} from './dice';
import type { Fitting } from './fitted';
import {
  capped,
  crateBeside,
  decked,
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
  SKIRT,
  swept,
  WALL_THICK,
} from './frame';
import {
  driver,
  floorLaid,
  lampsTo,
  pole,
  signBoard,
  underneath,
} from './parts';
import {
  ball,
  type Coat,
  crate,
  discPlates,
  inner,
  outer,
  PANE,
  type Plate,
  tube,
} from './plates';
import { hole, sheet } from './sheet';
import { partitionAt } from './solid';
import { endWall, partition, walled } from './walls';

const SPRING = 1.9;
/** Where its sides end and the window it is driven from begins, and that one's floor. */
const SHOWN = 3.1;
const STAGE = 0.1;
const PITCH = 0.9;
const LAMPS_HIGH = 2.02;

/** Where the plan of its nose turns, from where that begins round its right side to its middle. */
const noseLine = (nose: number): number[] => {
  const folds = foldsOf(nose, 8);
  return [SHOWN, ...folds, (folds.at(-1) ?? NOSE_AT) + SIDE_AT - nose];
};

/** The window it is driven from: glass from the floor to the roof, all round. */
function shown(
  dice: TrainDice,
  { white, soft, chrome }: Record<'white' | 'soft' | 'chrome', Coat>,
  under: Line,
): Plate[] {
  const nose = 0.1 + 0.7 * dice.waist;
  const line = noseLine(nose);
  const end = line.at(-1) ?? NOSE_AT;
  const round = (coat: Coat, v: readonly [number, number], out = 0): Plate[] =>
    LEFT_RIGHT.flatMap((side) =>
      sheet(roundedSkin(side, nose), coat, {
        u: [SHOWN, end],
        v,
        folds: line,
        raised: out,
      }),
    );
  /** All round it from its right to its left, drawn in by `by`. */
  const ring = (y: number, by: number): Vec3[] => {
    const [right, left] = [roundedSkin(1, nose), roundedSkin(-1, nose)];
    return [
      ...line.map((u) => right(u, y, -by)),
      ...line.toReversed().map((u) => left(u, y, -by)),
    ];
  };
  const lid = Array.from({ length: 6 }, (_, nth) => {
    const turn = (nth / 5) * (Math.PI / 2);
    return ring(1.97 + 0.13 * Math.sin(turn), 0.3 * (1 - Math.cos(turn)));
  });
  const over = (by: number): Array<readonly [number, number]> =>
    line.map((u) => {
      const [x, , z] = roundedSkin(1, nose)(u, 0, -by);
      return [x, z];
    });
  const spot = (z: number): Plate[] =>
    discPlates(
      inner('glass', 0, 'lamp'),
      [4.6, SPRING - 0.006, z],
      [0, -1, 0],
      0.07,
    );
  return [
    ...round(white, [SKIRT, STAGE]),
    ...round(white, [SPRING, 1.97]),
    ...round(PANE, [STAGE, SPRING], -0.03),
    ...round(chrome, [STAGE, STAGE + 0.018], 0.008),
    ...round(chrome, [SPRING - 0.015, SPRING + 0.003], 0.008),
    ...lofted(white, lid),
    ...decked(white, over(0.3), ROOF_AT, 1),
    ...decked(inner('plastic', 0xbc_b8_ae), over(0.02), STAGE, 1),
    ...decked(soft, over(0.02), SPRING, -1),
    ...LEFT_RIGHT.flatMap((side) =>
      crateBeside(
        side,
        chrome,
        [3.05, SKIRT, SIDE_AT - 0.05],
        [3.14, 1.95, SIDE_AT + 0.004],
      ),
    ),
    // Strips of light low on its face, as far round it as they go.
    ...LEFT_RIGHT.flatMap((side) =>
      sheet(roundedSkin(side, nose), outer('glass', 0, 'beam'), {
        u: [end - 0.95, end - 0.45],
        v: [-0.13, -0.08],
        folds: line,
        raised: 0.012,
      }),
    ),
    ...crate(
      white,
      [NOSE_AT - 0.22, 1.96, -0.66],
      [NOSE_AT - 0.02, 2.085, 0.66],
    ),
    signBoard(-0.015, [1.28, 1.965, 2.08]),
    ...partition(inner('fabric', darker(brightDye(dice), 0.42)), PANE, SHOWN, [
      under,
      SPRING,
    ]),
    // Whoever drives it, on a stand and in the light.
    ...tube(
      inner('metal', 0xc8_c9_c8),
      [
        [4.05, STAGE, 0.1],
        [4.05, STAGE + 0.05, 0.1],
      ],
      0.34,
      20,
    ),
    ...discPlates(
      inner('metal', 0xc8_c9_c8),
      [4.05, STAGE + 0.05, 0.1],
      [0, 1, 0],
      0.34,
      0,
      20,
    ),
    ...driver([4.05, STAGE + 0.05, 0.1], 0.12, {
      arms: [
        { armSwing: 0.05, splayed: 0.12, elbow: 0.05 },
        { armSwing: 0.55, splayed: 0.08, elbow: 0.75 },
      ],
      headTurn: 0.3,
      bowed: 0,
    }),
    ...tube(
      inner('metal', 0xc8_c9_c8),
      [
        [4.38, STAGE, 0.42],
        [4.38, 1.02, 0.42],
      ],
      0.02,
    ),
    ...ball(inner('plastic', 0xcc_1a_14), [4.38, 1.05, 0.42], 0.05),
    ...[-0.7, 0, 0.7].flatMap((z) => spot(z)),
  ];
}

/** A shop's window on wheels: glass to the floor, chrome, and somebody on show at the front. */
export const shopWindow: Fitting = (dice, doorWide) => {
  const white = outer(
    'plastic',
    oneOf([0xd4_d1_c8, paleDye(dice), deepDye(dice), 0xd4_d1_c8], dice.face),
  );
  const soft = inner('plastic', 0xdc_d9_cf);
  const chrome = outer('metal', 0xd6_d7_d8);
  const chromeIn = inner('metal', 0xd6_d7_d8);
  const plush = inner('fabric', darker(brightDye(dice), 0.5));
  const roof = roofArch(SIDE_AT, SPRING, ROOF_AT, 5);
  const under = roofArch(SIDE_AT - WALL_THICK, SPRING, ROOF_AT - 0.035, 5);
  const way = doorWide / 2 + 0.09;
  return {
    half: (hasCab) => {
      const end = hasCab ? SHOWN : END_AT;
      return [
        ...walled({
          skin: [[Infinity, white]],
          lining: [[Infinity, soft]],
          rims: chrome,
          leaf: chrome,
          leafIn: chromeIn,
          pane: PANE,
          windows: [
            hole(0, 2.9, [0.2, 1.78], 0.05),
            ...(hasCab ? [] : [hole(4, 1.7, [0.2, 1.78], 0.05)]),
          ],
          doorPane: [0.42, 0.2, 1.72],
          doorSpan: doorWide,
          rounding: 0.05,
          springsAt: SPRING,
          sidesTo: end,
        }),
        ...swept(white, roof, [0, end]),
        ...swept(soft, under, [0, end], true),
        ...underneath(hasCab ? 4.1 : END_AT - 0.1),
        ...floorLaid(inner('plastic', 0xb6_b1_a6), end),
        ...lampsTo(PITCH, end).flatMap((x) =>
          discPlates(
            inner('glass', 0, 'lamp'),
            [x, LAMPS_HIGH, 0],
            [0, -1, 0],
            0.16,
          ),
        ),
        ...LEFT_RIGHT.flatMap((side) =>
          [-1, 1].flatMap((to) =>
            pole(chromeIn, DOORS_AT + to * way, side, LAMPS_HIGH + 0.03),
          ),
        ),
        // Something to sit round, back to back.
        ...crate(plush, [0, FLOOR_AT, -0.3], [0.6, 0.45, 0.3]),
        ...tube(
          plush,
          [
            [0.6, FLOOR_AT, 0],
            [0.6, 0.449, 0],
          ],
          0.3,
          18,
        ),
        ...discPlates(plush, [0.6, 0.449, 0], [0, 1, 0], 0.3, 0, 18),
        ...(hasCab
          ? [
              ...capped(white, roof, SPRING, SHOWN),
              ...shown(dice, { white, soft, chrome }, under),
            ]
          : endWall(white, soft, PANE, roof, SPRING)),
      ];
    },
    footing: 'wood',
    solid: (hasCab) => [
      [
        [0, -0.3],
        [0.85, 0.3],
      ],
      ...(hasCab ? [partitionAt(SHOWN)] : []),
    ],
    // Whoever drives it is on show, in as much light as the rest of it.
    lampRow: [PITCH, LAMPS_HIGH, 0, NOSE_AT],
    lampGlow: lampLight(dice),
    lights: {
      spans: [
        [0, 1.45],
        [3.15, 4.85],
      ],
      band: [0.2, 1.78],
    },
    headlamps: {
      at: [
        [-0.1, -0.7],
        [-0.1, 0.7],
      ],
      shade: beamLight(dice),
    },
  };
};
