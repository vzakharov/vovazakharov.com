import type { Ranged } from '@/kernel/shared/typings';

import type { Mark } from '../../figure';
import { chase, lesson, LESSON_ROUND, sulk } from './numbers';
import { asOne } from './once';
import {
  BASIN_RIM,
  mirrors,
  overhead,
  SHUT_DOOR,
  shutIn,
  TURN_TAKES,
} from './places';
import { type Number, TO_DOOR } from './stage';

/** How many beats a number may take: `from` with any whole number of `roundsOf` more. */
type Lengths = Ranged & { roundsOf: number };

/** The point a number was made about, in the coordinates it is made in. */
export type About = { about: Mark };

/** A number as a night has a use for it. */
export type Piece = About & {
  number: Number;
  beats: Lengths;
  /** What it is done at: a free place of any floor, a stall's shut door, or a basin's rim. */
  at: 'floor' | 'stall' | 'basin';
};

/** The middle of the floor they are made for. */
const MIDDLE: Mark = { u: 0.5, v: 0.4, yaw: TO_DOOR };

/** All they do of a night, by name. */
export const REPERTOIRE = {
  lesson: {
    number: lesson,
    beats: {
      from: 4 * LESSON_ROUND,
      to: 9 * LESSON_ROUND,
      roundsOf: LESSON_ROUND,
    },
    at: 'floor',
    about: MIDDLE,
  },
  chase: {
    number: chase,
    beats: { from: 146, to: 160, roundsOf: 2 },
    at: 'floor',
    about: MIDDLE,
  },
  sulk: {
    number: sulk,
    beats: { from: 172, to: 200, roundsOf: 2 },
    at: 'floor',
    about: MIDDLE,
  },
  overhead: {
    number: overhead,
    beats: { from: 80, to: 180, roundsOf: 2 },
    at: 'floor',
    about: MIDDLE,
  },
  asOne: {
    number: asOne,
    beats: { from: 110, to: 190, roundsOf: 2 },
    at: 'floor',
    about: MIDDLE,
  },
  shutIn: {
    number: shutIn,
    beats: { from: 164, to: 190, roundsOf: 2 },
    at: 'stall',
    about: SHUT_DOOR,
  },
  mirrors: {
    number: mirrors,
    beats: {
      from: 20 + 2 * TURN_TAKES,
      to: 20 + 5 * TURN_TAKES,
      roundsOf: TURN_TAKES,
    },
    at: 'basin',
    about: BASIN_RIM,
  },
} as const satisfies Readonly<Record<string, Piece>>;

export type NumberName = keyof typeof REPERTOIRE;
