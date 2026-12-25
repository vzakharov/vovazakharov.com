import type { Row } from '../../chip';
import { drawnOut, shaking, slide, steps } from '../lib/strokes';
import type { Ask, Cry } from './ask';

/** A noise that comes again and again, lower and later each time. */
const crumbling = (from: number, times: number): Row[] =>
  Array.from({ length: times }, (_, n) => [
    ...slide(from - 5 * n, from - 5 * n - 14, 5 + n, {
      volume: 14 - (9 * n) / times,
      colour: 0,
    }),
    ...drawnOut(1 + n, () => ({ pitch: 60, volume: 0, colour: 0 })),
  ]).flat();

/** The ways a player falls apart. */
const DEATHS: Record<
  'spiral' | 'melt' | 'crumble' | 'stall',
  (ask: Ask) => Cry
> = {
  /** Down the scale in threes, each lower than the last. */
  spiral: ({ at, colour }) => ({
    tone: Array.from({ length: 7 }, (_, n) =>
      steps([at(11 - 2 * n), at(9 - 2 * n), at(7 - 2 * n)], 3, {
        volume: 14 - n,
        colour,
        dies: 0.3,
      }),
    ).flat(),
    burst: [
      ...slide(108, 92, 8, { colour: 0 }),
      ...drawnOut(46, () => ({ pitch: 60, volume: 0, colour: 0 })),
      ...slide(92, 70, 18, { colour: 0 }),
    ],
  }),
  /** One note that runs down, shaking more and more. */
  melt: ({ own, colour }) => ({
    tone: shaking(slide(own + 14, own - 26, 62, { colour, bend: 1.3 }), 7, 7),
    burst: slide(100, 84, 10, { colour: 0 }),
  }),
  /** Piece by piece. */
  crumble: ({ own, colour }) => ({
    tone: slide(own + 5, own - 30, 26, { colour }),
    burst: crumbling(112, 7),
  }),
  /** A motor that stops: the same turn, slower and lower. */
  stall: ({ own, colour }) => ({
    tone: [2, 2, 3, 3, 4, 5, 6, 8, 11].flatMap((frames, n) =>
      slide(own + 10 - 3 * n, own + 3 - 4 * n, frames, {
        volume: 14 - n,
        colour,
      }),
    ),
    burst: slide(104, 78, 16, { colour: 0 }),
  }),
};

/** How a machine's player falls apart, by its dice. */
export const diesOf = (ask: Ask): Cry =>
  DEATHS[
    ask.rolls.among('death', ['spiral', 'melt', 'crumble', 'stall'] as const)
  ](ask);
