import type { Habits } from '../model/habits';
import type { CAT_IN_A_MUG } from './cat-in-a-mug';
import type { DANCING_ONE } from './dancing-one';
import type { SIDELONG } from './sidelong';

/** When sidelong's sack is out of the paper, and the head in that, and whatever hangs from its body. */
const SACK_OUT = 3;
const HEAD_IN_SACK = 5;
const TRUNK_OUT = 8;

/** What `sidelong` is like: quick, and as much at home on a wall or a ceiling as on a floor. */
export const SIDELONG_HABITS = {
  climbTakes: 23,
  leaves: {
    'right-fingers': 1.5,
    'right-hand': SACK_OUT,
    'left-hand': SACK_OUT,
    face: HEAD_IN_SACK,
    eye: HEAD_IN_SACK,
    'eye-lid': HEAD_IN_SACK,
    'other-eye': HEAD_IN_SACK,
    lips: HEAD_IN_SACK,
    teeth: HEAD_IN_SACK,
    'neck-behind': HEAD_IN_SACK,
    'neck-before': HEAD_IN_SACK,
    'left-side': TRUNK_OUT,
    'right-side': TRUNK_OUT,
    belly: TRUNK_OUT,
    navel: TRUNK_OUT,
    'left-arm': TRUNK_OUT,
    'right-arm': TRUNK_OUT,
    'left-under': 10.5,
    'right-under': 10.5,
  } satisfies Record<keyof typeof SIDELONG, number>,
  strolls: {
    speed: 0.16,
    trails: 0,
    stays: { from: 40, to: 90 },
    before: 90,
    after: 150,
  },
} satisfies Habits;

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
