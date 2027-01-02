import { beamLight, brightDye, lampLight, metalDye, oneOf } from './dice';
import type { Fitting } from './fitted';
import {
  capped,
  crateBeside,
  DOORS_AT,
  END_AT,
  FLOOR_AT,
  LEFT_RIGHT,
  type Line,
  NOSE_AT,
  ROOF_AT,
  roofArch,
  SIDE_AT,
  SKIRT,
  swept,
  WALL_THICK,
} from './frame';
import {
  driver,
  type Faces,
  floorLaid,
  headlamp,
  pole,
  signBoard,
  underneath,
} from './parts';
import {
  type Coat,
  crate,
  flatPlate,
  inner,
  inPairs,
  outer,
  PANE,
  type Plate,
} from './plates';
import { hole } from './sheet';
import { blockAbout, partitionAt, seatsAlong, seatSpans } from './solid';
import { endWall, faced, partition, walled, type Walling } from './walls';

const SPRING = 1.72;
const CAB = 3.15;
/** How far from its middle its seats begin, and how far along it the pole is that stands there. */
const SEATS_AT = 0.84;
const POLE_AT = 0.8;
const TUBES = { high: 2, off: 0.62 } as const;

/** Its headlamps, as the old stock's are, and as big as it pleases. */
const EYES: Faces = [
  [[0.42, 0, 0.29]],
  [
    [0.35, -0.78, 0.16],
    [0.35, 0.78, 0.16],
  ],
  [
    [0.42, -0.36, 0.2],
    [0.42, 0.36, 0.2],
  ],
  [
    [0.42, -0.5, 0.13],
    [0.42, 0, 0.13],
    [0.42, 0.5, 0.13],
  ],
];

/** Its ribs along both sides from `from` to `to`, one every `pitch`. */
const ribs = (
  coat: Coat,
  pitch: number,
  spans: ReadonlyArray<readonly [number, number]>,
): Plate[] => {
  const lows = Array.from(
    { length: Math.ceil(1.06 / pitch) },
    (_, nth) => pitch * nth - 0.2,
  );
  const [out, back] = [SIDE_AT + 0.012, SIDE_AT - 0.005];
  return LEFT_RIGHT.flatMap((side) =>
    spans.flatMap(([from, to]) =>
      lows.flatMap((low) => {
        const high = low + pitch * 0.53;
        const line = (y: number, z: number, normalY: number): Plate =>
          flatPlate(
            coat,
            [
              [from, y, side * out],
              [to, y, side * out],
              [to, y === low ? z : y, side * (y === low ? out : back)],
              [from, y === low ? z : y, side * (y === low ? out : back)],
            ],
            normalY === 0 ? [0, 0, side] : [0, normalY, 0],
          );
        return [line(low, high, 0), line(high, high, 1)];
      }),
    ),
  );
};

/** What runs round its face `wide` in from the edge of it, `proud` of it. */
function bezel(coat: Coat, roof: Line, wide: number, proud: number): Plate[] {
  const line: Line = [[SKIRT, -SIDE_AT], ...roof, [SKIRT, SIDE_AT]];
  const inwards = ([y, z]: Line[number]): Line[number] => [
    SPRING + (y - SPRING) * (1 - (y > SPRING ? wide / (ROOF_AT - SPRING) : 0)),
    z * (1 - wide / SIDE_AT),
  ];
  return inPairs(line).map(([a, b]) => {
    const [c, d] = [inwards(b), inwards(a)];
    const x = NOSE_AT + proud;
    return flatPlate(
      coat,
      [
        [x, ...a],
        [x, ...b],
        [x, ...c],
        [x, ...d],
      ],
      [1, 0, 0],
    );
  });
}

/** Shells to sit in along both sides, `many` of them between `from` and `to`. */
const shells = (coat: Coat, from: number, to: number, many: number): Plate[] =>
  LEFT_RIGHT.flatMap((side) =>
    Array.from({ length: many }, (_, nth) => {
      const at = from + ((to - from) * (nth + 0.5)) / many;
      return [
        ...crateBeside(
          side,
          coat,
          [at - 0.21, 0.4, SEATS_AT],
          [at + 0.21, 0.45, 1.28],
        ),
        ...crateBeside(
          side,
          coat,
          [at - 0.21, 0.45, 1.23],
          [at + 0.21, 0.86, 1.29],
        ),
      ];
    }).flat(),
  );

/** Bare steel: ribs, a stripe of the line's colour, tubes of light and a slit to look out through. */
export const bareSteel: Fitting = (dice, doorWide) => {
  const plate = outer(
    'metal',
    oneOf([0xa4_a5_a4, 0xa9_a3_98, 0x98_a0_a6], dice.metal),
  );
  const rib = outer('metal', 0xb6_b7_b6);
  const line = brightDye(dice);
  const grey = inner(
    'plastic',
    oneOf([0xae_b1_b0, 0xb5_ae_9f, 0x9f_ad_a8, 0xb2_a6_a8], dice.pale),
  );
  const rail = inner('metal', metalDye(dice));
  const black = outer('rubber', 0x24_24_26);
  const blackIn = inner('plastic', 0x1f_20_22);
  const pitch = oneOf([0.085, 0.13, 0.26], dice.bend);
  const walling = (hasCab: boolean): Walling => ({
    skin: [
      [1.64, plate],
      [1.705, outer('plastic', line)],
      [Infinity, plate],
    ],
    lining: [[Infinity, grey]],
    rims: black,
    leaf: plate,
    leafIn: grey,
    pane: PANE,
    windows: [
      hole(0, 1.5, [0.98, 1.56], 0.05),
      hole(hasCab ? 3.65 : 4, 1.15, [0.98, 1.56], 0.05),
    ],
    doorPane: [0.4, 0.95, 1.58],
    doorSpan: doorWide,
    rounding: 0.05,
    springsAt: SPRING,
    sidesTo: hasCab ? NOSE_AT : END_AT,
  });
  const roof = roofArch(SIDE_AT, SPRING, ROOF_AT, 4);
  const under = roofArch(SIDE_AT - WALL_THICK, SPRING, ROOF_AT - WALL_THICK, 4);
  const eyes = oneOf(EYES, dice.face);
  const way = doorWide / 2 + 0.07;
  return {
    half: (hasCab) => {
      const walls = walling(hasCab);
      const end = hasCab ? NOSE_AT : END_AT;
      const within = hasCab ? CAB : END_AT;
      return [
        ...walled(walls),
        ...ribs(rib, pitch, [
          [0, DOORS_AT - way],
          [DOORS_AT + way, END_AT - 0.09],
        ]),
        ...swept(plate, roof, [0, end]),
        ...swept(grey, under, [0, end - WALL_THICK], true),
        ...underneath(),
        ...floorLaid(inner('rubber', 0x58_59_5b), END_AT),
        ...seatSpans(way, hasCab).flatMap(([from, to]) =>
          shells(inner('plastic', line), from, to, 3),
        ),
        ...LEFT_RIGHT.flatMap((side) => [
          ...crateBeside(
            side,
            inner('glass', 0, 'lamp'),
            [0, TUBES.high, TUBES.off - 0.035],
            [within - 0.2, TUBES.high + 0.03, TUBES.off + 0.035],
          ),
          ...[-1, 1].flatMap((to) =>
            pole(rail, DOORS_AT + to * (way + 0.02), side * 0.9, 2.02),
          ),
        ]),
        ...pole(rail, POLE_AT, 0, 2.04),
        ...(hasCab
          ? [
              ...faced(walls, SIDE_AT, [
                hole(0, 2.3, [0.92 + 0.3 * dice.waist, 1.5], 0.08),
              ]),
              ...capped(plate, roof, SPRING, NOSE_AT),
              ...bezel(rib, roof, 0.06, 0.012),
              ...eyes.flatMap((eye) =>
                headlamp(rib, outer('glass', 0, 'beam'), eye, 0.07),
              ),
              signBoard(0.016, [1.5, 1.79, 1.93]),
              ...partition(grey, PANE, CAB, [under, SPRING]),
              ...crate(blackIn, [4.5, FLOOR_AT, -1.18], [4.88, 0.9, 1.18]),
              ...crate(blackIn, [3.7, FLOOR_AT, 0.18], [4.15, 0.5, 0.72]),
              ...crate(
                black,
                [NOSE_AT, -0.45, -0.3],
                [NOSE_AT + 0.3, -0.25, 0.3],
              ),
              ...driver(
                [3.95, FLOOR_AT, 0.45],
                0,
                {
                  arms: [
                    { armSwing: 0.9, splayed: 0.05, elbow: 0.4 },
                    { armSwing: 0.9, splayed: 0.05, elbow: 0.4 },
                  ],
                  headTurn: 0.1,
                  bowed: 0,
                },
                0.5,
              ),
            ]
          : endWall(plate, grey, PANE, roof, SPRING)),
      ];
    },
    footing: 'metal',
    solid: (hasCab) => [
      ...seatsAlong(seatSpans(way, hasCab), SEATS_AT),
      blockAbout(POLE_AT, 0, 0.02),
      ...(hasCab ? [partitionAt(CAB)] : []),
    ],
    lampRow: [1, TUBES.high, TUBES.off, CAB],
    lampGlow: lampLight(dice),
    lights: {
      spans: [
        [0, 0.75],
        [3.42, 4.58],
      ],
      band: [0.98, 1.56],
    },
    headlamps: {
      at: eyes.map(([up, right]) => [up, right]),
      shade: beamLight(dice),
    },
  };
};
