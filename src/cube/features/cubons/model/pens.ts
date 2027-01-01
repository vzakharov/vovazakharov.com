import { memo } from '@/dice/shared/lib/memo';
import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  type CarriedSheet,
  type Inked,
  PEN_KINDS,
  type PenKind,
} from '@/cube/shared/backend-protocol';
import {
  hsl,
  type Look,
  lookGap,
  oklab,
  type Rgb,
  toHex,
} from '@/cube/shared/lib/colour';

/** How many inks each pen's is the best of: with more, the inks of a set are farther apart, and the sets more alike. */
const OFFERED = 16;

const WHITE: Look = [1, 0, 0];

/** How far off white an ink of each kind has to be, by OKLab, for its line to show on paper: a thin one farther than a broad one. */
const LEAST_OFF_WHITE: Record<PenKind, number> = {
  ballpoint: 0.45,
  pencil: 0.45,
  marker: 0.23,
  crayon: 0.23,
  lipstick: 0.23,
};

/** How much a step in light counts for beside one in hue: two shades of blue are less to draw with than a blue and a red. */
const LIGHT_COUNTS = 0.5;

/** How far off grey, by OKLab, an ink's hue counts for half of what it ever can: past that, a pale lilac is nearly as much a purple as a strong one. */
const HALF_HUED = 0.05;

const Inks = roll.over(
  roll.key(PEN_KINDS),
  roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      hue: roll.uniform(0, 360),
      saturation: roll.uniform(0.2, 1),
      lightness: roll.uniform(0.1, 0.75),
    }),
  ),
);

const word = pathHash('0');
const sets = memo<readonly Inked[]>(64);

/** `look` as it counts for whoever draws with it, which is mostly by its hue. */
function countedOf([light, red, yellow]: Look): Look {
  const strong = HALF_HUED + Math.hypot(red, yellow);
  return [LIGHT_COUNTS * light, red / strong, yellow / strong];
}

/** How good an ink that looks like `look` is for a pen of `kind` beside those `taken`: one too faint is worse than any that is not. */
const worthOf = (kind: PenKind, look: Look, taken: readonly Look[]): number => {
  const spare = lookGap(look, WHITE) - LEAST_OFF_WHITE[kind];
  return spare < 0
    ? spare
    : Math.min(
        ...taken.map((other) => lookGap(countedOf(look), countedOf(other))),
      );
};

type Offer = { rgb: Rgb; look: Look; worth: number };

/** What any ink offered is better than. */
const NO_INK: Offer = { rgb: [0, 0, 0], look: [0, 0, 0], worth: -Infinity };

/**
 * The pens that come with the cubon of ID `cubon` and with no other: one of
 * each kind there is, each in an ink far from the others'.
 */
export const pensOf = (cubon: string): readonly Inked[] =>
  sets(cubon, () => {
    const inks = rollWith(Inks, (path) =>
      word(`cube/cubons/${cubon}/pens/${path}`),
    );
    const taken: Look[] = [];
    return PEN_KINDS.map((kind): Inked => {
      let best = NO_INK;
      for (let nth = 0; nth < OFFERED; nth += 1) {
        const { hue, saturation, lightness } = inks.at(kind).at({ nth });
        const rgb = hsl(hue, saturation, lightness);
        const look = oklab(rgb);
        const worth = worthOf(kind, look, taken);
        if (worth > best.worth) best = { rgb, look, worth };
      }
      taken.push(best.look);
      return { kind, ink: toHex(best.rgb) };
    });
  });

/** What `sheet` is drawn on with, by whoever carries `pens`: a cubon's sheet takes its own and no others. */
export const pensFor = (
  { cubon }: CarriedSheet,
  pens: readonly Inked[],
): readonly Inked[] => (cubon === undefined ? pens : pensOf(cubon));
