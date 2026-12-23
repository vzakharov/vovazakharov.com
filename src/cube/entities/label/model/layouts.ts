import type { Spot } from '@/cube/shared/lib/label';

import { type Dice, oneOf, whole } from './dice';
import type { Emblem } from './emblem';
import { bird, cat, eye, fish, flower, hand, tree } from './living';
import {
  anchor,
  crown,
  cube,
  flame,
  horseshoe,
  key,
  ship,
  tower,
} from './made';
import { numeral } from './numeral';
import { disc, type Half, ngon, set, type Shape } from './shapes';
import { moon, star, sun } from './sky';

const EMBLEMS: ReadonlyArray<(dice: Dice) => Emblem> = [
  sun,
  star,
  moon,
  fish,
  bird,
  cat,
  hand,
  eye,
  tree,
  flower,
  ship,
  tower,
  key,
  crown,
  anchor,
  flame,
  horseshoe,
  cube,
];

const each = (
  { figure, accent, detail }: Emblem,
  as: (shape: Shape) => Shape,
): Emblem => ({
  figure: as(figure),
  accent: as(accent),
  detail: as(detail),
});

const together = (emblems: readonly Emblem[]): Emblem => ({
  figure: emblems.flatMap(({ figure }) => figure),
  accent: emblems.flatMap(({ accent }) => accent),
  detail: emblems.flatMap(({ detail }) => detail),
});

/** How a label's `emblem` is set out over a space `half` its size each way. */
type Layout = (emblem: Emblem, half: Half, dice: Dice) => Emblem;

/** The most of a space's height an emblem takes. */
const FILLS = 0.94;

const alone: Layout = (emblem, { up }) =>
  each(emblem, (shape) => set(shape, { size: FILLS * up }));

/** Between two small marks. */
const flanked: Layout = (emblem, { along, up }, dice) => {
  const mark = dice('mark') < 0.5 ? disc([0, 0], 0.11) : ngon([0, 0], 0.17, 4);
  const beside = Math.min(along - 0.2, 1.24);
  const count = whole(dice('marks'), 1, 3);
  const spots = Array.from(
    { length: count },
    (_, i) => (i - (count - 1) / 2) * 0.38 * up,
  ).flatMap((y): Spot[] => [
    [beside, y],
    [-beside, y],
  ]);
  const { accent, ...rest } = alone(emblem, { along, up }, dice);
  return {
    ...rest,
    accent: [...accent, ...spots.flatMap((at) => set(mark, { at }))],
  };
};

/** Twice, face to face. */
const twinned: Layout = (emblem, { along, up }) => {
  const size = Math.min(FILLS * up, 0.47 * along);
  return together(
    [false, true].map((mirrored) =>
      each(emblem, (shape) =>
        set(shape, {
          at: [(mirrored ? 1 : -1) * along * 0.5, 0],
          size,
          mirrored,
        }),
      ),
    ),
  );
};

const thrice: Layout = (emblem, { along, up }) => {
  const size = Math.min(FILLS * up, 0.31 * along);
  return together(
    [-1, 0, 1].map((side) =>
      each(emblem, (shape) =>
        set(shape, {
          at: [side * along * 0.65, 0],
          size: side === 0 ? size * 1.15 : size,
        }),
      ),
    ),
  );
};

/** Beside a big number. */
const numbered: Layout = (emblem, { along, up }, dice) => {
  const count = whole(dice('number'), 1, 99);
  const size = Math.min(FILLS * up, 0.46 * along);
  const [side, digits] = [
    dice('side') < 0.5 ? 1 : -1,
    String(count).length,
  ] as const;
  const high = Math.min(0.8 * up, (0.44 * along) / (0.6 * digits));
  const beside = each(emblem, (shape) =>
    set(shape, { at: [-side * along * 0.48, 0], size }),
  );
  return {
    ...beside,
    figure: [
      ...beside.figure,
      ...set(numeral(count), { at: [side * along * 0.48, 0], size: high }),
    ],
  };
};

/** Every way an emblem is set out, the plainer ones oftener. */
const LAYOUTS: readonly Layout[] = [
  alone,
  alone,
  flanked,
  flanked,
  twinned,
  thrice,
  numbered,
  numbered,
];

/** The picture of a label in a space `half` its size each way. */
export function pictured(dice: Dice, half: Half): Emblem {
  const emblem = oneOf(EMBLEMS, dice('emblem'))(dice);
  const facing =
    dice('facing') < 0.5
      ? emblem
      : each(emblem, (shape) => set(shape, { mirrored: true }));
  return oneOf(LAYOUTS, dice('layout'))(facing, half, dice);
}
