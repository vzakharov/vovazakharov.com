import { echoed, inTurn, shaking, slide } from '../lib/strokes';
import { type Ask, type Cry, ways } from './ask';
import type { Meaning } from './meaning';

/** The least that can be said of the aim's coming nearer, for what happens all the time: two notes by turns. */
function blip({ at, climbed, timbre, nth }: Ask): Cry {
  const from = climbed + (nth % 2) * 2;
  return { tone: slide(at(from), at(from + 1), 4, { volume: 11, timbre }) };
}

const chime = ways('chime', [
  ({ own, at, climbed, interval, timbre }) => ({
    tone: [
      ...inTurn([own], 3, { timbre }),
      ...inTurn([at(climbed)], 4, { timbre, dies: 0.3 }),
      ...slide(at(climbed + interval), at(climbed + interval), 13, { timbre }),
    ],
  }),
  ({ own, at, climbed, interval, timbre }) => ({
    tone: [
      ...inTurn(
        [own, at(climbed), at(climbed + 2), at(climbed + interval)],
        2,
        {
          timbre,
          dies: 0.2,
        },
      ),
      ...slide(at(climbed + 7), at(climbed + 7), 9, { volume: 11, timbre }),
    ],
  }),
  ({ own, at, climbed, interval, timbre }) => ({
    tone: [
      ...slide(own, at(climbed), 5, { timbre }),
      ...echoed(inTurn([at(climbed + interval)], 6, { timbre }), 2),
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
    ({ own, timbre }) => ({
      tone: inTurn([own + 1, own, own - 5], 5, { timbre, dies: 0.4 }),
    }),
    ({ own, timbre }) => ({
      tone: inTurn([own - 8, own - 9], 7, { timbre, dies: 0.2 }),
    }),
    ({ own, at, climbed, timbre }) => ({
      tone: inTurn([own, at(climbed - 1), at(climbed - 3)], 5, { timbre }),
    }),
  ]),
  good: ({ own, at, scaleDegree, interval, timbre, isCommon }) => ({
    tone: isCommon
      ? slide(own, own + 5, 4, { volume: 10, timbre })
      : inTurn([own, at(scaleDegree + interval)], 3, { timbre }),
  }),
  bad: ways('bad', [
    ({ own, timbre }) => ({
      tone: shaking(slide(own - 3, own - 16, 20, { timbre }), 1.5, 5),
    }),
    ({ own, timbre }) => ({
      tone: inTurn([own - 6, own - 12, own - 18], 6, { timbre, dies: 0.3 }),
    }),
    ({ own, timbre }) => ({
      tone: inTurn([own - 17, own - 16, own - 17, own - 16, own - 19], 4, {
        timbre,
        dies: 0.1,
      }),
    }),
  ]),
  warns: ways('warns', [
    ({ own, timbre }) => ({
      tone: inTurn([own - 12, own - 6, own - 12, own - 6], 4, {
        volume: 11,
        timbre,
        dies: 0.2,
      }),
    }),
    ({ own, timbre }) => ({
      tone: shaking(slide(own - 14, own - 8, 16, { volume: 11, timbre }), 2, 4),
    }),
  ]),
  plain: ({ own, timbre, nth }) => ({
    tone: slide(own - 5 + (nth % 3), own - 9, 4, { volume: 8, timbre }),
  }),
};
