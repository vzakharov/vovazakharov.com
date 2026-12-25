import { echoed, shaking, slide, stepped } from '../lib/strokes';
import { type Ask, type Cry, ways } from './ask';
import type { Meaning } from './meaning';

/** The least that can be said of the aim's coming nearer, for what happens all the time: two notes by turns. */
function blip({ at, reached, colour, nth }: Ask): Cry {
  const from = reached + (nth % 2) * 2;
  return { tone: slide(at(from), at(from + 1), 4, { volume: 11, colour }) };
}

const chime = ways('chime', [
  ({ own, at, reached, leap, colour }) => ({
    tone: [
      ...stepped([own], 3, { colour }),
      ...stepped([at(reached)], 4, { colour, dies: 0.3 }),
      ...slide(at(reached + leap), at(reached + leap), 13, { colour }),
    ],
  }),
  ({ own, at, reached, leap, colour }) => ({
    tone: [
      ...stepped([own, at(reached), at(reached + 2), at(reached + leap)], 2, {
        colour,
        dies: 0.2,
      }),
      ...slide(at(reached + 7), at(reached + 7), 9, { volume: 11, colour }),
    ],
  }),
  ({ own, at, reached, leap, colour }) => ({
    tone: [
      ...slide(own, at(reached), 5, { colour }),
      ...echoed(stepped([at(reached + leap)], 6, { colour }), 2),
    ],
  }),
]);

/**
 * What a change of number sounds like by what it means: up for what is good,
 * down or low for what is not, so that nobody has to be told which is which.
 */
export const TOLD: Record<Meaning, (ask: Ask) => Cry> = {
  // What it was is said first in its own voice, then how far the aim has come.
  near: (ask) => (ask.isCommon ? blip : chime)(ask),
  far: ways('far', [
    ({ own, colour }) => ({
      tone: stepped([own + 1, own, own - 5], 5, { colour, dies: 0.4 }),
    }),
    ({ own, colour }) => ({
      tone: stepped([own - 8, own - 9], 7, { colour, dies: 0.2 }),
    }),
    ({ own, at, reached, colour }) => ({
      tone: stepped([own, at(reached - 1), at(reached - 3)], 5, { colour }),
    }),
  ]),
  good: ({ own, at, degree, leap, colour, isCommon }) => ({
    tone: isCommon
      ? slide(own, own + 5, 4, { volume: 10, colour })
      : stepped([own, at(degree + leap)], 3, { colour }),
  }),
  bad: ways('bad', [
    ({ own, colour }) => ({
      tone: shaking(slide(own - 3, own - 16, 20, { colour }), 1.5, 5),
    }),
    ({ own, colour }) => ({
      tone: stepped([own - 6, own - 12, own - 18], 6, { colour, dies: 0.3 }),
    }),
    ({ own, colour }) => ({
      tone: stepped([own - 17, own - 16, own - 17, own - 16, own - 19], 4, {
        colour,
        dies: 0.1,
      }),
    }),
  ]),
  warns: ways('warns', [
    ({ own, colour }) => ({
      tone: stepped([own - 12, own - 6, own - 12, own - 6], 4, {
        volume: 11,
        colour,
        dies: 0.2,
      }),
    }),
    ({ own, colour }) => ({
      tone: shaking(slide(own - 14, own - 8, 16, { volume: 11, colour }), 2, 4),
    }),
  ]),
  plain: ({ own, colour, nth }) => ({
    tone: slide(own - 5 + (nth % 3), own - 9, 4, { volume: 8, colour }),
  }),
};
