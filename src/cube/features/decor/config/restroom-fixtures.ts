import type { Quad } from '@/cube/entities/world';

import { oneOf, type Tools, type Vary } from '../lib/tools';
import type { Bank, Fitted, Row } from '../model/restroom-plan';
import { ENDS, lengthOf } from '../model/restroom-runs';
import { RECIPES } from './recipes';
import { CHROME, PORCELAIN, shifted } from './restroom-stalls';

const DARK = 0x14_15_17;
const STEEL = 0x8c_90_92;
const PAPER = 0xec_e8_dc;

/** How high a basin's rim is, in metres. */
const RIM = 0.85;

/** The middle of each of a row's fixtures along its wall. */
function middles({ from, to, count }: Row): number[] {
  const each = (to - from) / count;
  return Array.from({ length: count }, (_, i) => from + (i + 0.5) * each);
}

/** A tap standing at `[x, y, z]`, its spout out over the basin. */
function tap(
  { block, beam, prism }: Tools,
  vary: Vary,
  y: number,
  z: number,
): Quad[] {
  const foot = prism([0, y, z], 0.022, 0.02, 'metal', CHROME, { sides: 6 });
  if (vary(0) < 0.5) {
    // A goose neck, a wing either side of it.
    return [
      foot,
      beam([0, y, z], [0, y + 0.2, z], 0.02, 'metal', CHROME),
      beam(
        [0, y + 0.2, z - 0.01],
        [0, y + 0.2, z + 0.13],
        0.02,
        'metal',
        CHROME,
      ),
      beam(
        [0, y + 0.205, z + 0.13],
        [0, y + 0.15, z + 0.13],
        0.018,
        'metal',
        CHROME,
      ),
      block([-0.08, y, z - 0.015], [0.03, 0.045, 0.03], 'metal', CHROME),
      block([0.08, y, z - 0.015], [0.03, 0.045, 0.03], 'metal', CHROME),
    ].flat();
  }
  // One you press down on.
  return [
    foot,
    prism([0, y, z], 0.02, 0.1, 'metal', CHROME, { sides: 6 }),
    beam([0, y + 0.075, z], [0, y + 0.055, z + 0.13], 0.024, 'metal', CHROME),
    prism([0, y + 0.105, z], 0.027, 0.02, 'metal', CHROME),
  ].flat();
}

/** The trap under a basin whose waste is at `z`, and its way into the wall. */
const trap = ({ prism, beam }: Tools, y: number, z: number): Quad[] =>
  [
    prism([0, y - 0.22, z], 0.018, 0.22, 'metal', CHROME, { sides: 6 }),
    prism([0, y - 0.26, z], 0.035, 0.09, 'metal', CHROME, { sides: 6 }),
    beam([0, y - 0.19, z], [0, y - 0.19, 0], 0.03, 'metal', CHROME),
  ].flat();

/** A basin hung on the wall, the middle of its back at x 0. */
const hungBasin = (tools: Tools, vary: Vary): Quad[] =>
  [
    tools.vessel(
      [
        { y: 0.66, z: 0.14, rx: 0.1, rz: 0.14 },
        { y: 0.74, z: 0.19, rx: 0.21, rz: 0.19, square: 0.2 },
        { y: RIM - 0.02, z: 0.215, rx: 0.265, rz: 0.215, square: 0.5 },
        { y: RIM, z: 0.215, rx: 0.255, rz: 0.21, square: 0.5 },
        { y: RIM - 0.008, z: 0.255, rx: 0.195, rz: 0.135, square: 0.15 },
        { y: RIM - 0.08, z: 0.25, rx: 0.16, rz: 0.11 },
        { y: RIM - 0.13, z: 0.24, rx: 0.02, rz: 0.02 },
      ],
      16,
      'plastic',
      PORCELAIN,
    ),
    tap(tools, vary, RIM - 0.004, 0.07),
    trap(tools, 0.68, 0.16),
  ].flat();

/** One basin let into its `wide` metres of a counter `deep` metres deep. */
const inCounter = (
  tools: Tools,
  vary: Vary,
  wide: number,
  deep: number,
  stone: number,
): Quad[] =>
  [
    tools.vessel(
      [
        { y: RIM, z: deep / 2, rx: wide / 2, rz: deep / 2, square: 1 },
        { y: RIM, z: 0.3, rx: 0.21, rz: 0.15 },
      ],
      16,
      'plastic',
      stone,
    ),
    tools.vessel(
      [
        { y: RIM, z: 0.3, rx: 0.222, rz: 0.162 },
        { y: RIM + 0.008, z: 0.3, rx: 0.212, rz: 0.152 },
        { y: RIM - 0.01, z: 0.3, rx: 0.195, rz: 0.135 },
        { y: RIM - 0.1, z: 0.295, rx: 0.15, rz: 0.1 },
        { y: RIM - 0.14, z: 0.29, rx: 0.02, rz: 0.02 },
      ],
      16,
      'plastic',
      PORCELAIN,
    ),
    tap(tools, vary, RIM, 0.09),
    trap(tools, RIM - 0.14, 0.29),
  ].flat();

const STONE = [0x2a_2c_2e, 0x8a_82_74, 0xc8_c4_b8, 0x4a_2c_22] as const;

/** A row of basins with mirrors over them, in its wall's frame. */
export function sinksOf(tools: Tools, row: Row): Quad[] {
  const { block, panel } = tools;
  const { from, to, count, vary } = row;
  const wide = lengthOf(row) / count;
  const [middle, whole] = [(from + to) / 2, to - from];
  const deep = 0.54;
  const stone = oneOf(STONE, vary(1));
  const isCounter = vary(2) < 0.55;
  const mirror = (at: number, w: number, y: number, tall: number) =>
    [
      block([at, y, 0], [w, tall, 0.018], 'metal', STEEL),
      panel(
        [at - w / 2 + 0.012, y + 0.012, 0.0185],
        [w - 0.024, 0, 0],
        [0, tall - 0.024, 0],
        'glass',
        0xaa_b8_b8,
      ),
    ].flat();
  const taps: Vary = (k) => vary(10 + k);
  return [
    middles(row).flatMap((at) =>
      shifted(
        isCounter
          ? inCounter(tools, taps, wide, deep, stone)
          : hungBasin(tools, taps),
        [at, 0, 0],
      ),
    ),
    isCounter
      ? [
          block(
            [middle, RIM - 0.17, deep - 0.02],
            [whole, 0.17, 0.02],
            'plastic',
            stone,
          ),
          ...[from + 0.01, to - 0.01].map((x) =>
            block(
              [x, RIM - 0.17, 0],
              [0.02, 0.17, deep - 0.02],
              'plastic',
              stone,
            ),
          ),
          block([middle, RIM, 0], [whole, 0.09, 0.012], 'plastic', stone),
        ].flat()
      : [],
    vary(3) < 0.5
      ? mirror(middle, whole - 0.08, 1.14, 0.8)
      : middles(row).flatMap((at) => mirror(at, 0.46, 1.14, 0.76)),
    // Soap between every two, and what has run down the wall from it.
    middles(row)
      .slice(1)
      .filter((_, i) => i % 2 === 0)
      .flatMap((at) => {
        const x = at - wide / 2;
        return [
          block(
            [x, 0.97, 0],
            [0.09, 0.15, 0.085],
            'plastic',
            vary(4) < 0.5 ? PORCELAIN : DARK,
          ),
          block([x, 0.955, 0.05], [0.03, 0.015, 0.03], 'metal', CHROME),
        ].flat();
      }),
  ].flat();
}

/** One urinal, the middle of its back at x 0. */
const urinal = ({ vessel, block, disc, beam }: Tools): Quad[] =>
  [
    vessel(
      [
        { y: 0.5, z: 0.1, rx: 0.07, rz: 0.1 },
        { y: 0.58, z: 0.14, rx: 0.155, rz: 0.15, tilt: 0.02 },
        { y: 0.76, z: 0.155, rx: 0.19, rz: 0.175, tilt: 0.12, square: 0.15 },
        { y: 0.88, z: 0.15, rx: 0.19, rz: 0.17, tilt: 0.25, square: 0.25 },
        { y: 0.875, z: 0.15, rx: 0.16, rz: 0.135, tilt: 0.25, square: 0.15 },
        { y: 0.7, z: 0.14, rx: 0.14, rz: 0.11, tilt: 0.12 },
        { y: 0.6, z: 0.13, rx: 0.03, rz: 0.03 },
      ],
      16,
      'plastic',
      PORCELAIN,
    ),
    block([0, 0.6, 0], [0.34, 0.6, 0.022], 'plastic', PORCELAIN),
    beam([0, 1.12, 0.045], [0, 1.4, 0.045], 0.026, 'metal', CHROME),
    beam([0, 1.39, 0.045], [0, 1.39, 0], 0.03, 'metal', CHROME),
    disc([0, 1.3, 0.05], 0.03, 0.045, 'metal', CHROME),
    beam([0, 0.52, 0.08], [0, 0.4, 0.08], 0.04, 'metal', CHROME),
    beam([0, 0.41, 0.08], [0, 0.41, 0], 0.04, 'metal', CHROME),
  ].flat();

/** A row of urinals, now and then a screen between each two. */
export const urinalsOf = (tools: Tools, row: Row): Quad[] =>
  middles(row).flatMap((at, i) => [
    ...shifted(urinal(tools), [at, 0, 0]),
    ...(i === 0 || row.vary(0) < 0.4
      ? []
      : tools.block(
          [at - lengthOf(row) / row.count / 2, 0.55, 0],
          [0.02, 0.85, 0.4],
          'plastic',
          oneOf([0x5c_66_6a, 0x2c_56_54, 0x8a_8a_82], row.vary(1)),
        )),
  ]);

/** What hangs on a restroom's walls, each with the middle of its back at x 0. */
export const HUNG_THINGS: Readonly<
  Record<Fitted['as'], (tools: Tools, vary: Vary) => Quad[]>
> = {
  dryer: ({ block, disc, prism }, vary) =>
    [
      block(
        [0, 1.12, 0],
        [0.28, 0.24, 0.15],
        vary(1) < 0.5 ? 'metal' : 'plastic',
        vary(1) < 0.5 ? CHROME : PORCELAIN,
      ),
      disc([0, 1.24, 0.15], 0.036, 0.014, 'metal', CHROME, { lid: STEEL }),
      prism([0, 1.06, 0.09], 0.035, 0.06, 'metal', STEEL),
    ].flat(),

  towels: (tools, vary) => {
    const { block, panel } = tools;
    const case_ = vary(1) < 0.5 ? CHROME : PORCELAIN;
    const out = 0.05 + 0.13 * vary(2);
    return [
      block([0, 1.2, 0], [0.29, 0.36, 0.11], 'metal', case_),
      panel([-0.05, 1.28, 0.111], [0.1, 0, 0], [0, 0.16, 0], 'glass', DARK),
      // The next one, pulled half out.
      panel(
        [-0.1, 1.2 - out, 0.075],
        [0.2, 0, 0],
        [0, out, -0.015],
        'paper',
        PAPER,
      ),
      RECIPES.bin.build(tools, vary),
    ].flat();
  },

  'changing-table': ({ block, panel }) =>
    [
      block([0, 0.88, 0], [0.86, 0.5, 0.1], 'plastic', 0xb4_b2_a6),
      block([0, 1.32, 0.1], [0.3, 0.03, 0.02], 'plastic', 0x8c_8a_80),
      panel(
        [-0.38, 0.93, 0.1005],
        [0.76, 0, 0],
        [0, 0.34, 0],
        'plastic',
        0xa6_a4_98,
      ),
      // A small one lying on it, as its label shows it.
      panel(
        [-0.09, 1.08, 0.101],
        [0.13, 0, 0],
        [0, 0.05, 0],
        'plastic',
        0x2a_4a_7a,
      ),
      panel(
        [0.055, 1.08, 0.101],
        [0.05, 0, 0],
        [0, 0.05, 0],
        'plastic',
        0x2a_4a_7a,
      ),
      panel(
        [-0.12, 1.055, 0.101],
        [0.24, 0, 0],
        [0, 0.012, 0],
        'plastic',
        0x2a_4a_7a,
      ),
    ].flat(),
};

/** A bucket on castors with a mop left standing in it, against the wall. */
export function mopOf(
  { prism, beam, block, vessel }: Tools,
  vary: Vary,
): Quad[] {
  const lean = 0.12 * (vary(1) - 0.5);
  const yellow = 0xe0_b0_10;
  return [
    vessel(
      [
        { y: 0.05, z: 0.24, rx: 0.13, rz: 0.11, square: 0.5 },
        { y: 0.32, z: 0.24, rx: 0.17, rz: 0.145, square: 0.5 },
        { y: 0.32, z: 0.24, rx: 0.155, rz: 0.13, square: 0.5 },
        { y: 0.24, z: 0.24, rx: 0.14, rz: 0.12, square: 0.5 },
      ],
      8,
      'plastic',
      yellow,
    ),
    prism([0, 0.23, 0.24], 0.12, 0.01, 'rubber', 0x1c_20_1a),
    ...[-0.1, 0.1].map((x) =>
      block([x, 0, 0.22], [0.03, 0.05, 0.05], 'rubber', DARK),
    ),
    block([0, 0.32, 0.3], [0.26, 0.08, 0.05], 'plastic', yellow),
    beam(
      [0.03, 0.26, 0.23],
      [0.03 + lean, 1.42, 0.03],
      0.026,
      'wood',
      0xb0_8c_5c,
    ),
    prism([0.03, 0.24, 0.23], 0.09, 0.14, 'fabric', 0x9a_96_88, { top: 0.03 }),
  ].flat();
}

/** Pipes under the ceiling along a bank's wall, one of them coming down in its last stall. */
export function pipesOf(tools: Tools, { from, to }: Bank, vary: Vary): Quad[] {
  const paint = oneOf([0x7a_7c_78, PORCELAIN, 0x4a_6a_58], vary(0));
  const along = (y: number, z: number, radius: number) =>
    shifted(
      tools.disc([0, 0, 0], radius, to - from, 'metal', paint, { sides: 8 }),
      [from, y, z],
      Math.PI / 2,
    );
  const down = from > ENDS.from + 0.01 ? from + 0.12 : to - 0.12;
  return [
    along(2.17, 0.1, 0.055),
    along(2.2, 0.24, 0.025),
    tools.prism([down, 0, 0.1], 0.055, 2.17, 'metal', paint, { lid: null }),
    tools.prism([down, 2.06, 0.1], 0.07, 0.04, 'metal', paint),
  ].flat();
}
