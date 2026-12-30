import type { Drawn } from '../model/drawn';
import type { Habits } from '../model/habits';
import type { CAT_IN_A_MUG } from './cat-in-a-mug';
import type { DANCING_ONE } from './dancing-one';
import { SIDELONG } from './sidelong';

/** The lines of a drawing leaving it one by one over the seconds its climb takes, the last drawn first. */
const lastFirst = (lines: Drawn, climbTakes: number): Habits['leaves'] => {
  const names = Object.keys(lines).toReversed();
  return Object.fromEntries(
    names.map((name, nth) => [name, (climbTakes * (nth + 1)) / names.length]),
  );
};

/** What `sidelong` is like. */
export const SIDELONG_HABITS: Habits = {
  climbTakes: 24,
  leaves: lastFirst(SIDELONG, 24),
  strolls: null,
};

/** When the big one's face is out of the paper, all of it at once. */
const FACE = 28;

/** What `dancing-one` is like: the feet are out first, and the rest of it after them. What is written on its sheet stays there. */
export const DANCING_ONE_HABITS = {
  climbTakes: 46,
  leaves: {
    'right-foot': 3,
    'right-toe': 3,
    'left-foot': 5.5,
    'left-toe': 5.5,
    'little-legs': 8,
    'left-leg': 17,
    'between-legs': 17,
    'right-leg': 20,
    'left-sleeve': 23.5,
    'right-sleeve': 25.5,
    chin: FACE,
    bag: FACE,
    'left-eye': FACE,
    'right-eye': FACE,
    mouth: FACE,
  } satisfies Partial<Record<keyof typeof DANCING_ONE, number>>,
  strolls: {
    speed: 0.07,
    trails: 0.24,
    stays: { from: 130, to: 250 },
    before: 260,
    after: 260,
  },
} satisfies Habits;

/** When the cat's head is out of the paper, all of it at once. */
const HEAD = 2.5;

/** What `cat-in-a-mug` is like: slow, and never without the mug, which has it by the ear. */
export const CAT_IN_A_MUG_HABITS = {
  climbTakes: 47,
  leaves: {
    head: HEAD,
    'small-ear-root': HEAD,
    'small-ear': HEAD,
    'big-ear': HEAD,
    'left-eye': HEAD,
    'right-eye': HEAD,
    'right-pupil': HEAD,
    'left-pupil': HEAD,
    mouth: HEAD,
    arm: 10.5,
    mug: 19,
    handle: 20,
    feet: 21,
  } satisfies Record<keyof typeof CAT_IN_A_MUG, number>,
  strolls: {
    speed: 0.05,
    trails: 0,
    stays: { from: 110, to: 180 },
    before: 170,
    after: 200,
  },
} satisfies Habits;
