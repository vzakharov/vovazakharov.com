import type { Quad, Room } from '@/cube/entities/world';

import { DRIES, film } from '../../../wet';
import { footfall, type Gone } from '../../acts';
import {
  FISH_PER_UNIT,
  footPlacing,
  GROUND,
  type OfLeg,
  type Placing,
  SHOES,
} from '../../figure';
import { WATER_PAINT } from './paint';

/** One wet shoe on the floor: which, where its drawing is there, and when it was put down. */
export type Print = OfLeg & { sole: Placing; putDownAt: number };

/** Every step it takes in a room from second `from` to `to` of the night. */
export function printsOf(
  gone: Gone,
  [from, to]: readonly [number, number],
): readonly Print[] {
  const made: Print[] = [];
  const last = Math.ceil(gone.beats.at(to));
  for (let nth = Math.floor(gone.beats.at(from)); nth <= last; nth += 1) {
    const fell = footfall(gone, nth);
    if (fell === null || fell.lands < from || fell.lands > to) continue;
    const { leg, foot, lands } = fell;
    made.push({
      ofLeg: leg,
      putDownAt: lands,
      sole: footPlacing(leg, foot, FISH_PER_UNIT),
    });
  }
  return made;
}

/** How high off the floor a print is, in the sheet's units, for that not to be seen through it. */
const LIES = 3.2;

/** The sole of a shoe and its heel, as far of the way from its heel to its ball, and how long and wide either is of that. */
const SOLES = [
  { at: 0.95, long: 0.46, wide: 0.21 },
  { at: 0.06, long: 0.19, wide: 0.17 },
];

/** What is not dry yet, by `now` of the night, of the steps it took in a room. */
export const printed = (
  room: Room,
  steps: readonly Print[],
  now: number,
): Quad[] =>
  steps.flatMap(({ ofLeg, sole, putDownAt }) => {
    const gone = (now - putDownAt) / DRIES;
    if (gone <= 0 || gone >= 1) return [];
    const { ball, heel } = SHOES[ofLeg];
    const long = heel - ball;
    const left = Math.sqrt(1 - gone);
    return SOLES.flatMap(({ at, wide, long: length }) => {
      const middle = heel - long * at;
      return film(
        room,
        (across, down) => sole([middle - down, GROUND - LIES, -across]),
        [long * wide * left, long * length * left],
        WATER_PAINT,
      );
    });
  });
