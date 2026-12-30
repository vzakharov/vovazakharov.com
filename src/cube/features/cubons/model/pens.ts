import { memo } from '@/dice/shared/lib/memo';
import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type {
  CarriedSheet,
  Inked,
  PenKind,
} from '@/cube/shared/backend-protocol';
import { hsl, toHex } from '@/cube/shared/lib/colour';

/** How many pens of the eight are for colour; the last is for lines. */
const COLOURS = 7;

/** How far a colour may be off its even share of the wheel, in degrees. */
const OFF = 9;

const Pens = roll.struct({
  /** Where on the wheel the first of the colours is. */
  turn: roll.uniform(0, 360),
  colours: roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      off: roll.uniform(-OFF, OFF),
      saturation: roll.uniform(0.68, 0.95),
      /** Between the least and the most its place allows. */
      light: roll.uniform(0, 1),
    }),
  ),
  dark: roll.struct({
    hue: roll.uniform(0, 360),
    saturation: roll.uniform(0.2, 0.7),
    lightness: roll.uniform(0.1, 0.16),
  }),
});

/** How light every other colour is, from the least: neighbours on the wheel are told apart by it too. */
const LEAST_LIGHT = [0.5, 0.33] as const;
const LIGHTER = 0.08;

const COLOURED: PenKind = 'marker';
const LINED: PenKind = 'ballpoint';

const word = pathHash('0');
const sets = memo<readonly Inked[]>(64);

/**
 * The eight pens that come with the cubon of ID `cubon` and with no other:
 * seven markers round the whole colour wheel, and a dark ballpoint for lines.
 */
export const pensOf = (cubon: string): readonly Inked[] =>
  sets(cubon, () => {
    const { turn, colours, dark } = rollWith(Pens, (path) =>
      word(`cube/cubons/${cubon}/pens/${path}`),
    );
    const markers = Array.from({ length: COLOURS }, (_, nth): Inked => {
      const { off, saturation, light } = colours.at({ nth });
      const hue = (turn + (nth * 360) / COLOURS + off + 360) % 360;
      const least = LEAST_LIGHT[nth % 2] ?? LEAST_LIGHT[0];
      return {
        kind: COLOURED,
        ink: toHex(hsl(hue, saturation, least + LIGHTER * light)),
      };
    });
    const { hue, saturation, lightness } = dark;
    return [
      ...markers,
      { kind: LINED, ink: toHex(hsl(hue, saturation, lightness)) },
    ];
  });

/** What `sheet` is drawn on with, by whoever carries `pens`: a cubon's sheet takes its own and no others. */
export const pensFor = (
  { cubon }: CarriedSheet,
  pens: readonly Inked[],
): readonly Inked[] => (cubon === undefined ? pens : pensOf(cubon));
