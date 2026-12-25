import type { Surface } from '@/cube/shared/lib/surface';
import type { Counter } from '@/cube/entities/theme';
import type { Quad } from '@/cube/entities/world';

import { RECIPES } from '../../things';
import { oneOf, type Tools, type Vary } from '../../tools';
import type { Bank } from '../model/bank';
import type { HungThing } from '../model/draws';
import type { Row } from '../model/plan';
import { longOf, midwayOf, PLASTER } from '../model/runs';
import { BRUSHED, INK, PLATED, PORCELAIN, shifted } from './finish';

const PAPER = 0xec_e8_dc;

/** How high a basin's rim is, in metres. */
const RIM = 0.85;

/** A tap standing at `[x, y, z]`, its spout out over the basin. */
function tap(
  { block, beam, prism }: Tools,
  vary: Vary,
  y: number,
  z: number,
): Quad[] {
  const foot = prism([0, y, z], 0.022, 0.02, 'metal', PLATED, { sides: 6 });
  if (vary(0) < 0.5) {
    // A goose neck, a wing either side of it.
    return [
      foot,
      beam([0, y, z], [0, y + 0.2, z], 0.02, 'metal', PLATED),
      beam(
        [0, y + 0.2, z - 0.01],
        [0, y + 0.2, z + 0.13],
        0.02,
        'metal',
        PLATED,
      ),
      beam(
        [0, y + 0.205, z + 0.13],
        [0, y + 0.15, z + 0.13],
        0.018,
        'metal',
        PLATED,
      ),
      block([-0.08, y, z - 0.015], [0.03, 0.045, 0.03], 'metal', PLATED),
      block([0.08, y, z - 0.015], [0.03, 0.045, 0.03], 'metal', PLATED),
    ].flat();
  }
  // One you press down on.
  return [
    foot,
    prism([0, y, z], 0.02, 0.1, 'metal', PLATED, { sides: 6 }),
    beam([0, y + 0.075, z], [0, y + 0.055, z + 0.13], 0.024, 'metal', PLATED),
    prism([0, y + 0.105, z], 0.027, 0.02, 'metal', PLATED),
  ].flat();
}

/** The trap under a basin whose waste is at `z`, and its way into the wall. */
const trap = ({ prism, beam }: Tools, y: number, z: number): Quad[] =>
  [
    prism([0, y - 0.22, z], 0.018, 0.22, 'metal', PLATED, { sides: 6 }),
    prism([0, y - 0.26, z], 0.035, 0.09, 'metal', PLATED, { sides: 6 }),
    beam([0, y - 0.19, z], [0, y - 0.19, 0], 0.03, 'metal', PLATED),
  ].flat();

/** A basin hung on the wall, and a shelf over it, the middle of its back at x 0. */
const hungBasin = (tools: Tools, vary: Vary): Quad[] =>
  [
    tools.block([0, 1.086, 0], [0.44, 0.014, 0.115], 'metal', PLATED),
    tools.vessel(
      [
        { y: 0.66, forth: 0.14, half: [0.1, 0.14] },
        { y: 0.74, forth: 0.19, half: [0.21, 0.19], square: 0.2 },
        { y: RIM - 0.02, forth: 0.215, half: [0.265, 0.215], square: 0.5 },
        { y: RIM, forth: 0.215, half: [0.255, 0.21], square: 0.5 },
        { y: RIM - 0.008, forth: 0.255, half: [0.195, 0.135], square: 0.15 },
        { y: RIM - 0.08, forth: 0.25, half: [0.16, 0.11] },
        { y: RIM - 0.13, forth: 0.24, half: [0.02, 0.02] },
      ],
      16,
      'plastic',
      PORCELAIN,
    ),
    tap(tools, vary, RIM - 0.004, 0.07),
    trap(tools, 0.68, 0.16),
  ].flat();

/** What something is made of, and its paint. */
type Finish = readonly [Surface, number];

/** One basin let into its `wide` metres of a counter `deep` metres deep. */
const inCounter = (
  tools: Tools,
  vary: Vary,
  wide: number,
  deep: number,
  finish: Finish,
): Quad[] =>
  [
    tools.vessel(
      [
        { y: RIM, forth: deep / 2, half: [wide / 2, deep / 2], square: 1 },
        { y: RIM, forth: 0.3, half: [0.21, 0.15] },
      ],
      16,
      ...finish,
    ),
    tools.vessel(
      [
        { y: RIM, forth: 0.3, half: [0.222, 0.162] },
        { y: RIM + 0.008, forth: 0.3, half: [0.212, 0.152] },
        { y: RIM - 0.01, forth: 0.3, half: [0.195, 0.135] },
        { y: RIM - 0.1, forth: 0.295, half: [0.15, 0.1] },
        { y: RIM - 0.14, forth: 0.29, half: [0.02, 0.02] },
      ],
      16,
      'plastic',
      PORCELAIN,
    ),
    tap(tools, vary, RIM, 0.09),
    trap(tools, RIM - 0.14, 0.29),
  ].flat();

/** What each counter is made of: a cast slab is painted trim. */
const COUNTERS: Readonly<Record<Counter, Finish>> = {
  dark: ['trim', 0x34_34_36],
  speckled: ['trim', 0xb0_ac_a0],
  steel: ['metal', BRUSHED],
};

/** A row of basins with mirrors over them, in its wall's frame. */
export function sinksOf(tools: Tools, row: Row, counter: Counter): Quad[] {
  const { block, panel } = tools;
  const { from, to, middles, vary } = row;
  const [middle, whole] = [midwayOf(row), longOf(row)];
  const wide = whole / middles.length;
  const deep = 0.54;
  const finish = COUNTERS[counter];
  const isCounter = vary(2) < 0.55;
  const mirror = (at: number, w: number, y: number, tall: number) =>
    [
      block([at, y, 0], [w, tall, 0.018], 'metal', BRUSHED),
      panel(
        [at - w / 2 + 0.022, y + 0.022, 0.0185],
        [w - 0.044, 0, 0],
        [0, tall - 0.044, 0],
        'glass',
        0xaa_b8_b8,
      ),
    ].flat();
  const taps: Vary = (k) => vary(10 + k);
  return [
    middles.flatMap((at) =>
      shifted(
        isCounter
          ? inCounter(tools, taps, wide, deep, finish)
          : hungBasin(tools, taps),
        [at, 0, 0],
      ),
    ),
    isCounter
      ? [
          block(
            [middle, RIM - 0.17, deep - 0.02],
            [whole, 0.17, 0.02],
            ...finish,
          ),
          ...[from + 0.01, to - 0.01].map((x) =>
            block([x, RIM - 0.17, 0], [0.02, 0.17, deep - 0.02], ...finish),
          ),
          block([middle, RIM, 0], [whole, 0.09, 0.012], ...finish),
        ].flat()
      : [],
    vary(3) < 0.5
      ? mirror(middle, whole - 0.08, 1.14, 0.8)
      : middles.flatMap((at) => mirror(at, 0.46, 1.14, 0.76)),
    // Soap between every two.
    middles
      .slice(1)
      .filter((_, i) => i % 2 === 0)
      .flatMap((at) => {
        const x = at - wide / 2;
        return [
          block(
            [x, 0.97, 0],
            [0.09, 0.15, 0.085],
            'plastic',
            vary(4) < 0.5 ? PORCELAIN : INK,
          ),
          block([x, 0.955, 0.05], [0.03, 0.015, 0.03], 'metal', PLATED),
        ].flat();
      }),
  ].flat();
}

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
      prism([0, 1.06, 0.09], 0.035, 0.06, 'metal', BRUSHED),
    ].flat(),

  towels: (tools, vary) => {
    const { block, panel } = tools;
    const case_ = vary(1) < 0.5 ? PLATED : PORCELAIN;
    const out = 0.05 + 0.13 * vary(2);
    return [
      block([0, 1.2, 0], [0.29, 0.36, 0.11], 'metal', case_),
      panel([-0.05, 1.28, 0.111], [0.1, 0, 0], [0, 0.16, 0], 'plastic', INK),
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
      block([x, 0, 0.22], [0.03, 0.05, 0.05], 'rubber', INK),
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
