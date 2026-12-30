import type { Quad } from '@/cube/entities/world';

import { RECIPES } from '../../things';
import {
  BRUSHED,
  JET,
  oneOf,
  PLATED,
  PORCELAIN,
  shifted,
  type Tools,
  type Vary,
} from '../../tools';
import type { Bank } from '../model/bank';
import type { HungThing } from '../model/draws';
import type { Row } from '../model/plan';
import { longOf, PLASTER } from '../model/runs';

const PAPER = 0xec_e8_dc;

/** How far out of its wall and how high the mouth of a hand dryer is, in metres. */
export const DRYER_MOUTH = { out: 0.09, up: 1.06 } as const;

/** One urinal, the middle of its back at x 0. */
const urinal = ({ vessel, block, disc, beam }: Tools): Quad[] =>
  [
    vessel(
      [
        { y: 0.5, forth: 0.1, half: [0.07, 0.1] },
        { y: 0.58, forth: 0.14, half: [0.155, 0.15], fall: 0.02 },
        {
          y: 0.76,
          forth: 0.155,
          half: [0.19, 0.175],
          fall: 0.12,
          square: 0.15,
        },
        { y: 0.88, forth: 0.15, half: [0.19, 0.17], fall: 0.25, square: 0.25 },
        {
          y: 0.875,
          forth: 0.15,
          half: [0.16, 0.135],
          fall: 0.25,
          square: 0.15,
        },
        { y: 0.7, forth: 0.14, half: [0.14, 0.11], fall: 0.12 },
        { y: 0.6, forth: 0.13, half: [0.03, 0.03] },
      ],
      16,
      'plastic',
      PORCELAIN,
    ),
    block([0, 0.6, 0], [0.34, 0.6, 0.022], 'plastic', PORCELAIN),
    beam([0, 1.12, 0.045], [0, 1.4, 0.045], 0.026, 'metal', PLATED),
    beam([0, 1.39, 0.045], [0, 1.39, 0], 0.03, 'metal', PLATED),
    disc([0, 1.3, 0.05], 0.03, 0.045, 'metal', PLATED),
    beam([0, 0.52, 0.08], [0, 0.4, 0.08], 0.04, 'metal', PLATED),
    beam([0, 0.41, 0.08], [0, 0.41, 0], 0.04, 'metal', PLATED),
  ].flat();

/** A row of urinals, now and then a screen painted as the stalls' `board` between each two. */
export const urinalsOf = (tools: Tools, row: Row, board: number): Quad[] =>
  row.middles.flatMap((at, i) => [
    ...shifted(urinal(tools), [at, 0, 0]),
    ...(i === 0 || row.vary(0) < 0.4
      ? []
      : tools.block(
          [at - longOf(row) / row.middles.length / 2, 0.55, 0],
          [0.02, 0.85, 0.4],
          'plastic',
          board,
        )),
  ]);

/** What hangs on a restroom's walls, each with the middle of its back at x 0. */
export const HUNG_RECIPES: Readonly<
  Record<HungThing, (tools: Tools, vary: Vary) => Quad[]>
> = {
  dryer: ({ block, disc, prism }, vary) =>
    [
      block(
        [0, 1.12, 0],
        [0.28, 0.24, 0.15],
        vary(1) < 0.5 ? 'metal' : 'plastic',
        vary(1) < 0.5 ? PLATED : PORCELAIN,
      ),
      disc([0, 1.24, 0.15], 0.036, 0.014, 'metal', PLATED, { lid: BRUSHED }),
      prism(
        [0, DRYER_MOUTH.up, DRYER_MOUTH.out],
        0.035,
        0.06,
        'metal',
        BRUSHED,
      ),
    ].flat(),

  towels: (tools, vary) => {
    const { block, panel } = tools;
    const case_ = vary(1) < 0.5 ? PLATED : PORCELAIN;
    const out = 0.05 + 0.13 * vary(2);
    return [
      block([0, 1.2, 0], [0.29, 0.36, 0.11], 'metal', case_),
      panel([-0.05, 1.28, 0.111], [0.1, 0, 0], [0, 0.16, 0], 'plastic', JET),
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

  'changing-table': ({ block, panel }) => {
    /** A bar of the label, `wide` by `tall`, its bottom left at `[x, y]`. */
    const printed = (x: number, y: number, wide: number, tall: number) =>
      panel([x, y, 0.101], [wide, 0, 0], [0, tall, 0], 'plastic', 0x2a_4a_7a);
    return [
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
      printed(-0.09, 1.08, 0.13, 0.05),
      printed(0.055, 1.08, 0.05, 0.05),
      printed(-0.12, 1.055, 0.24, 0.012),
    ].flat();
  },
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
        { y: 0.05, forth: 0.24, half: [0.13, 0.11], square: 0.5 },
        { y: 0.32, forth: 0.24, half: [0.17, 0.145], square: 0.5 },
        { y: 0.32, forth: 0.24, half: [0.155, 0.13], square: 0.5 },
        { y: 0.24, forth: 0.24, half: [0.14, 0.12], square: 0.5 },
      ],
      8,
      'plastic',
      yellow,
    ),
    prism([0, 0.23, 0.24], 0.12, 0.01, 'rubber', 0x1c_20_1a),
    ...[-0.1, 0.1].map((x) =>
      block([x, 0, 0.22], [0.03, 0.05, 0.05], 'rubber', JET),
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
  const down = from > PLASTER.from + 0.01 ? from + 0.12 : to - 0.12;
  return [
    along(2.17, 0.1, 0.055),
    along(2.2, 0.24, 0.025),
    tools.prism([down, 0, 0.1], 0.055, 2.17, 'metal', paint, { lid: null }),
    tools.prism([down, 2.06, 0.1], 0.07, 0.04, 'metal', paint),
  ].flat();
}
