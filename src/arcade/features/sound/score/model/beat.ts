import type { Rolls } from '@/arcade/shared/rolls';

import type { Metre } from '../config/metres';
import { type Note, struck } from './note';
import { startsOf, stepsOf } from './rhythm';

/** How a machine drums: what one bar has in it, and what the last of a passage breaks into. */
export type Beat = {
  kicks: readonly number[];
  snares: readonly number[];
  /** Steps from one hat to the next, 0 for none. */
  hats: number;
  fill: 'none' | 'roll' | 'toms';
};

/** A drummer's habits by dice; `busy` is from 0 to 1. */
export function beatOf(metre: Metre, rolls: Rolls, busy: number): Beat {
  const starts = startsOf(metre);
  const steps = stepsOf(metre);
  const snares = metre.answers.flatMap((beat) => {
    const start = starts[beat];
    return start === undefined ? [] : [start];
  });
  const floor = rolls.weighed('floor', [
    ['every', 0.3 + busy],
    ['turns', 1.6],
    ['one', 1.2 - busy],
  ] as const);
  const kicks = starts.filter(
    (start, n) =>
      n === 0 ||
      floor === 'every' ||
      (floor === 'turns' && !snares.includes(start)),
  );
  const between = Array.from({ length: steps }, (_, at) => at).filter(
    (at) => at > 2 && at % 2 === 0 && !starts.includes(at),
  );
  const pushes = rolls.happens('pushes', 0.6)
    ? rolls
        .shuffled('pushed', between)
        .slice(0, rolls.whole('pushes/count', 1, 2))
    : [];
  return {
    kicks: [...kicks, ...pushes],
    snares: rolls.happens('snares', 0.85) ? snares : [],
    hats: rolls.weighed('hats', [
      [2, 3],
      [1, 2.2 * busy],
      [4, 1.4 * (1 - busy)],
      [0, 0.7],
    ]),
    fill: rolls.among('fill', ['none', 'roll', 'roll', 'toms']),
  };
}

/** `beat` for `bars` bars, one hit to a step, and its fill in the last beat of the last. */
export function drummed(beat: Beat, metre: Metre, bars: number): Note[] {
  const steps = stepsOf(metre);
  const lastBeat = steps * bars - (metre.beats.at(-1) ?? 4);
  return Array.from({ length: steps * bars }, (_, at): Note[] => {
    const step = at % steps;
    if (at >= lastBeat && beat.fill !== 'none') {
      const hit = beat.fill === 'toms' ? 'tom' : 'snare';
      return [struck(at, hit, 0.65 + (0.35 * (at - lastBeat)) / 4, 0.1)];
    }
    if (beat.snares.includes(step)) return [struck(at, 'snare')];
    if (beat.kicks.includes(step)) return [struck(at, 'kick')];
    if (beat.hats === 0 || step % beat.hats !== 0) return [];
    // The hats come in once a game has got going.
    return [struck(at, 'hat', step % 4 === 0 ? 0.9 : 0.6, 0.15)];
  }).flat();
}
