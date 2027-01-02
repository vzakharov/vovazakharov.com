import { mulberry32 } from '@/kernel/shared/lib/mulberry32';

import type { Spot } from '../../grid';
import { type WholeLine, wholeLine } from '../../network';
import { floorBy, legsOn } from '../../network/index.test-only';
import { type Tracks, tracks } from '../../track';
import { laying, type Run } from './run';

export const FLOOR = floorBy(0);

/** The ground drawn about as a lens does it, by up to ten rooms or so. */
const placeOf = (x: number, y: number): Spot => [
  x + 9 * Math.sin(y / 31) + 5 * Math.sin(x / 23 + 1),
  y + 9 * Math.sin(x / 37 + 2) + 5 * Math.sin(y / 19),
];

export const TRACKS: Tracks = tracks({ ...FLOOR, placeOf });

export function runOf(line: WholeLine): Run {
  const laid = laying(TRACKS, line);
  for (;;) {
    const { done, value } = laid.next();
    if (done === true) return value;
  }
}

const numbered = new Map(
  legsOn(FLOOR).map((leg) => {
    const whole = wholeLine(FLOOR, leg);
    return [whole.number, whole];
  }),
);

/** Lines of the floor, each with its run: some of its towns' own, and all that go from town to town. */
export const LAID: ReadonlyArray<readonly [WholeLine, Run]> = [
  ...numbered.values(),
]
  .filter(
    ({ isCircle, beyond }, nth) =>
      isCircle || beyond.some((next) => next !== null) || nth % 8 === 0,
  )
  .map((whole) => [whole, runOf(whole)]);

/** Dice that are the same for a line on every machine, as a floor's are. */
export const wordBy = (...path: readonly number[]): number => {
  let word = 1;
  for (const one of path)
    word = Math.floor(mulberry32(word * 31 + one)() * 2 ** 32);
  return word;
};
