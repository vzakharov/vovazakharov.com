import { METRE } from '@/cube/shared/lib/room-shape';
import type { Surface } from '@/cube/shared/lib/surface';
import type { Counter } from '@/cube/entities/theme';
import type { Quad } from '@/cube/entities/world';

import {
  BRUSHED,
  JET,
  PLATED,
  PORCELAIN,
  shifted,
  type Tools,
} from '../../tools';
import type { Row } from '../model/plan';
import { longOf, midwayOf } from '../model/runs';

/** How high a basin's rim is, in metres. */
const RIM = 0.85;

/** How a row of basins varies: whether they are let into one counter, and whether their taps have a goose neck. */
const isCounter = ({ vary }: Row): boolean => vary(2) < 0.55;
const isGoose = ({ vary }: Row): boolean => vary(10) < 0.5;

/** How far off the wall, in metres, a tap stands, and its spout beyond it. */
const TAP = { hung: 0.07, inCounter: 0.09, spout: 0.13 } as const;

/** How far out a counter reaches, in metres. */
const COUNTER_DEEP = 0.54;

/** A tap standing at `[x, y, z]`, its spout out over the basin. */
function tap(
  { block, beam, prism }: Tools,
  goose: boolean,
  y: number,
  z: number,
): Quad[] {
  const foot = prism([0, y, z], 0.022, 0.02, 'metal', PLATED, { sides: 6 });
  const over = z + TAP.spout;
  if (goose) {
    // A goose neck, a wing either side of it.
    return [
      foot,
      beam([0, y, z], [0, y + 0.2, z], 0.02, 'metal', PLATED),
      beam([0, y + 0.2, z - 0.01], [0, y + 0.2, over], 0.02, 'metal', PLATED),
      beam([0, y + 0.205, over], [0, y + 0.15, over], 0.018, 'metal', PLATED),
      block([-0.08, y, z - 0.015], [0.03, 0.045, 0.03], 'metal', PLATED),
      block([0.08, y, z - 0.015], [0.03, 0.045, 0.03], 'metal', PLATED),
    ].flat();
  }
  // One you press down on.
  return [
    foot,
    prism([0, y, z], 0.02, 0.1, 'metal', PLATED, { sides: 6 }),
    beam([0, y + 0.075, z], [0, y + 0.055, over], 0.024, 'metal', PLATED),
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
const hungBasin = (tools: Tools, goose: boolean): Quad[] =>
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
    tap(tools, goose, RIM - 0.004, TAP.hung),
    trap(tools, 0.68, 0.16),
  ].flat();

/** What something is made of, and its paint. */
type Finish = readonly [Surface, number];

/** One basin let into its `wide` metres of a counter. */
const inCounter = (
  tools: Tools,
  goose: boolean,
  wide: number,
  finish: Finish,
): Quad[] =>
  [
    tools.vessel(
      [
        {
          y: RIM,
          forth: COUNTER_DEEP / 2,
          half: [wide / 2, COUNTER_DEEP / 2],
          square: 1,
        },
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
    tap(tools, goose, RIM, TAP.inCounter),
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
  const deep = COUNTER_DEEP;
  const finish = COUNTERS[counter];
  const [inOne, goose] = [isCounter(row), isGoose(row)];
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
  return [
    middles.flatMap((at) =>
      shifted(
        inOne ? inCounter(tools, goose, wide, finish) : hungBasin(tools, goose),
        [at, 0, 0],
      ),
    ),
    inOne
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
            vary(4) < 0.5 ? PORCELAIN : JET,
          ),
          block([x, 0.955, 0.05], [0.03, 0.015, 0.03], 'metal', PLATED),
        ].flat();
      }),
  ].flat();
}

/** A place before a wall: how far off it, and how high, in room sides. */
export type Before = { offWall: number; highUp: number };

/** `Before` of a place told in metres. */
export const outAndUp = (out: number, up: number): Before => ({
  offWall: out * METRE,
  highUp: up * METRE,
});

/** The parts of a basin and its tap one may use, each before the middle of its back. */
export type BasinParts = {
  /** Where a hand works the tap, and where the water comes out. */
  tap: Before;
  spout: Before;
  /** The middle of the water at its fullest, half as `wide` and as `deep` as that is, and how high it is as it starts. */
  pool: Before & { wide: number; deep: number; starts: number };
  /** The front edge. */
  lip: Before;
};

/** Where the parts of each basin of `row` are. */
export function basinParts(row: Row): BasinParts {
  const [y, z] = isCounter(row)
    ? [RIM, TAP.inCounter]
    : [RIM - 0.004, TAP.hung];
  const [knob, mouth] = isGoose(row) ? [0.21, 0.15] : [0.125, 0.043];
  return {
    tap: outAndUp(z, y + knob),
    spout: outAndUp(z + TAP.spout, y + mouth),
    pool: {
      ...outAndUp(isCounter(row) ? 0.3 : 0.255, RIM - 0.002),
      wide: 0.185 * METRE,
      deep: 0.125 * METRE,
      starts: (RIM - 0.12) * METRE,
    },
    lip: outAndUp(isCounter(row) ? COUNTER_DEEP : 0.43, RIM + 0.005),
  };
}
