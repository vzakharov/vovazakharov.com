import type { Thing } from '@/cube/shared/lib/thing';

import { oneOf, type Recipe, type Vary } from '../../tools';
import { cabinet, type Colours, SEEN_FROM } from '../lib/cabinet';
import { outlineOf } from '../lib/outline';

const BODIES = [
  0x14_1a_3a, 0x1a_1a_1c, 0x3a_14_3a, 0x14_3a_2a, 0x4a_16_14, 0x5a_3a_1c,
  0xb8_b0_a0,
] as const;
const BRIGHT = [
  0xd0_20_20, 0xe8_b0_10, 0x20_60_c8, 0x20_90_40, 0xd0_50_a0, 0x18_a8_a8,
  0xe8_70_18,
] as const;
const BLACK = 0x0c_0c_0e;
const PANEL = 0x24_24_28;
const STEEL = 0x50_52_56;

const coloursOf = (vary: Vary): Colours => {
  const art = oneOf(BRIGHT, vary(1));
  return {
    body: oneOf(BODIES, vary(0)),
    art,
    edge: vary(3) < 0.35 ? BLACK : oneOf(BRIGHT, vary(2)),
    panel: PANEL,
    black: BLACK,
    steel: STEEL,
  };
};

/**
 * The cabinets games stand in. Each builds the faces a machine is known by
 * first — the glass, the marquee, the panel, then the band on its right side
 * and on its left — and `equipped` reads them by that order.
 */
export const CABINETS = {
  'arcade-cabinet': {
    cornered: true,
    rowed: true,
    islanded: true,
    build: (tools, vary) => {
      const make = vary(9);
      const colours = coloursOf(vary);
      // A small one, on a stand.
      if (make < 0.12) {
        const outline = outlineOf(tools, vary, {
          base: 0.74,
          chin: 0.82,
          stoutness: 0.46,
          across: 0.5,
        });
        return [
          cabinet(tools, outline, colours),
          tools.block([0, 0.7, 0.02], [0.56, 0.04, 0.56], 'wood', BLACK),
          tools.block([0, 0, 0.12], [0.34, 0.7, 0.3], 'wood', BLACK),
        ].flat();
      }
      const isGreat = make > 0.86;
      const outline = outlineOf(tools, vary, {
        base: 0,
        chin: 0.82 + 0.06 * vary(18),
        stoutness: 0.62 + 0.1 * vary(19),
        across: isGreat ? 0.92 : 0.62 + 0.08 * vary(17),
      });
      return cabinet(tools, outline, colours);
    },
  },

  // Its glass lies flat, and one looks down into it.
  'cocktail-cabinet': {
    gap: [0.35, 1],
    turn: 0.5,
    islanded: true,
    build: ({ block, panel }, vary) => {
      const { body, art, edge } = coloursOf(vary);
      const [wide, deep, tall] = [0.62, 0.7, 0.74];
      const glass = 0.52;
      const front = 0.09 + deep;
      return [
        panel(
          [-glass / 2, tall + SEEN_FROM, 0.2 + (glass * 3) / 4],
          [glass, 0, 0],
          [0, 0, (glass * -3) / 4],
          'screen',
          art,
        ),
        panel(
          [-0.22, tall - 0.14, front + SEEN_FROM],
          [0.44, 0, 0],
          [0, 0.11, 0],
          'screen',
          art,
        ),
        panel(
          [-0.24, tall - 0.151, front + 0.14],
          [0.48, 0, 0],
          [0, 0, -0.13],
          'plastic',
          PANEL,
        ),
        ...[1, -1].map((side) =>
          panel(
            [side * (wide / 2 + SEEN_FROM), tall - 0.17, 0.44 + side * 0.28],
            [0, 0, side * -0.56],
            [0, 0.14, 0],
            'plastic',
            art,
          ),
        ),
        block([0, tall - 0.2, 0.09], [wide, 0.18, deep], 'wood', body),
        block(
          [0, tall - 0.02, 0.07],
          [wide + 0.06, 0.02, deep + 0.04],
          'plastic',
          edge,
        ),
        block([0, tall - 0.17, front], [0.52, 0.018, 0.15], 'wood', BLACK),
        block([0, 0.04, 0.3], [0.2, tall - 0.24, 0.28], 'wood', BLACK),
        block([0, 0, 0.16], [0.5, 0.04, 0.56], 'metal', STEEL),
      ].flat();
    },
  },
} as const satisfies Partial<Record<Thing, Recipe>>;
