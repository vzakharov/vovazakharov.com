import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  type Label,
  LABEL_LONG,
  type Spot,
} from '@/cube/shared/matchbox-label';

import { pictured } from '../../emblem';
import {
  cropped,
  type Dice,
  oneOf,
  polar,
  rect,
  set,
  type Shape,
  stroke,
  whole,
} from '../../shape';
import { BACKDROPS } from './backdrops';
import { BORDERS } from './frames';
import { BRIGHT_INKS, DEEP_INKS, type Inks, SCHEMES, STOCKS } from './inks';
import { lettering } from './lettering';

const unit = roll.uniform(0, 1);

/**
 * What is rolled for the matchbox found in each room, by name. How rare a box
 * is would be one more name here: it moves no other draw, so every box keeps
 * its paint.
 */
const Rolls = roll.struct({
  matchbox: roll.over(
    roll.key({ n: roll.int, x: roll.big, y: roll.big }),
    roll.over({ segments: (name: string) => name }, unit),
  ),
});

const WHOLE: Spot = [LABEL_LONG, 1];

/** How far off its place an ink may be pressed, each way. */
const OFF_REGISTER = 0.028;

/** `dice` for one part of a label, whose names no other part shares. */
const partOf =
  (dice: Dice, part: string): Dice =>
  (name) =>
    dice(`${part}/${name}`);

/** The inks of a label on `paper`. */
function inksOf(dice: Dice, paper: number): Inks {
  const deep = whole(dice('deep'), 0, DEEP_INKS.length - 1);
  // Any deep ink but that one.
  const other = deep + whole(dice('other'), 1, DEEP_INKS.length - 1);
  return oneOf(
    SCHEMES,
    dice('scheme'),
  )({
    paper,
    deep: DEEP_INKS[deep] ?? DEEP_INKS[0],
    other: DEEP_INKS[other % DEEP_INKS.length] ?? DEEP_INKS[0],
    bright: oneOf(BRIGHT_INKS, dice('bright')),
  });
}

/** Where a box's corners and edges have lost their print, the paper showing. */
function worn(dice: Dice): Shape {
  const count = whole(dice('count') ** 2, 0, 7);
  return Array.from({ length: count }, (_, i) =>
    partOf(dice, String(i)),
  ).flatMap((one) => {
    const isEnd = one('end') < 0.4;
    const along = (2 * one('along') - 1) * LABEL_LONG;
    const at = isEnd
      ? ([Math.sign(along) * LABEL_LONG, 2 * one('up') - 1] as const)
      : ([along, one('up') < 0.5 ? -1 : 1] as const);
    const long = 0.04 + 0.09 * one('long');
    const turn = (isEnd ? Math.PI / 2 : 0) + 0.3 * (one('turn') - 0.5);
    return stroke(
      polar(-long, turn, at),
      polar(long, turn, at),
      0.02 + 0.03 * one('wide'),
    );
  });
}

/** A strip of lettering across a field, or none: the strip, its letters, and the space it leaves. */
function captioned(dice: Dice, [along, up]: Spot) {
  const none = { strip: [], letters: [], left: [along, up] as const, shift: 0 };
  if (dice('has') > 0.55) return none;
  const high = 0.24 + 0.08 * dice('high');
  const side = dice('side') < 0.7 ? -1 : 1;
  const middle = side * (up - high / 2);
  return {
    strip: rect([-along, middle - high / 2], [along, middle + high / 2]),
    letters: lettering(dice, 2 * along - 0.2, 0.58 * high, middle),
    left: [along, up - high / 2] as const,
    shift: (-side * high) / 2,
  };
}

/** The label `dice` rolls: a field, what is large across it, a border and a picture. */
function labelled(dice: Dice): Label {
  const paper = oneOf(STOCKS, dice('paper'));
  const inks = inksOf(partOf(dice, 'inks'), paper);
  const { margin, roundBy, round } = oneOf(BORDERS, dice('frame'));
  const [along, up] = [LABEL_LONG - margin, 1 - margin];
  const field: Spot = [along, up];
  const { strip, letters, left, shift } = captioned(partOf(dice, 'caption'), [
    along - roundBy,
    up - roundBy,
  ]);
  const picture = pictured(partOf(dice, 'picture'), left);
  const across = oneOf(BACKDROPS, dice('backdrop'));
  const lifted = (shape: Shape) => set(shape, { at: [0, shift] });
  const pressed = (part: keyof Inks, shape: Shape, half = WHOLE) => {
    const off = (way: string) =>
      (2 * dice(`${part}/${way}`) - 1) * OFF_REGISTER;
    const patches = cropped(
      set(shape, { at: [off('along'), off('up')] }),
      half,
    );
    return { paint: inks[part], patches };
  };
  return {
    paper,
    prints: [
      {
        paint: inks.ground,
        patches: rect([-along, -up], field),
      },
      pressed('under', across(partOf(dice, 'across'), field), field),
      pressed('figure', [...round(field), ...strip, ...lifted(picture.figure)]),
      pressed('accent', lifted(picture.accent)),
      pressed('detail', [...letters, ...lifted(picture.detail)]),
      { paint: paper, patches: cropped(worn(partOf(dice, 'worn')), WHOLE) },
    ].filter(({ patches }) => patches.length > 0),
  };
}

/**
 * The labels of all the matchboxes of the world of `seed`, each by the room it
 * was found in, which is all that its paint is rolled from.
 */
export function labels(
  seed: string,
): (n: number, x: bigint, y: bigint) => Label {
  const { matchbox } = rollWith(Rolls, pathHash(seed));
  return (n, x, y) => {
    const box = matchbox.at({ n, x, y });
    return labelled((name) => box.at(name));
  };
}
