import type { Habits } from '../model/habits';
import type { CAT_IN_A_MUG } from './cat-in-a-mug';
import type { DANCING_ONE } from './dancing-one';
import type { FISH_OUTLINED } from './fish-in-shoes';
import type { FISH_FILLED_IN } from './fish-in-shoes-filled';
import type { JARREN } from './jarren';
import type { NOBODY_IN_IT } from './nobody-in-it';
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

/** When the nose of `nobody-in-it` is out of the paper, and its first hair, and how long each next one waits. */
const NOSE = 21;
const HAIRS = { first: 33, apart: 0.6 };
const hair = (nth: number): number => HAIRS.first + nth * HAIRS.apart;

/** What `nobody-in-it` is like: in no hurry, with one hair always a little behind. */
export const NOBODY_IN_IT_HABITS = {
  climbTakes: 56,
  leaves: {
    'left-leg': 2,
    'right-leg': 4.5,
    bowl: 7.5,
    beard: 9.5,
    moustache: NOSE,
    nose: NOSE,
    'left-frame-side': 23.5,
    'left-frame': 23.5,
    'right-frame': 24.5,
    bridge: 25.5,
    'left-eye': 27,
    'right-eye': 28.5,
    lips: 30.5,
    smirk: 31.7,
    'hair-5': hair(0),
    'hair-7': hair(1),
    'hair-2': hair(2),
    'hair-9': hair(3),
    'hair-4': hair(4),
    'hair-10': hair(5),
    'hair-6': hair(6),
    'hair-1': hair(7),
    'hair-8': hair(8),
    'hair-3': hair(9),
    'straight-hair': 41,
  } satisfies Record<keyof typeof NOBODY_IN_IT, number>,
  strolls: {
    speed: 0.06,
    trails: 0.1,
    stays: { from: 180, to: 250 },
    withinRooms: 5,
    before: 190,
    after: 190,
  },
} satisfies Habits;

/** When her legs are out of the paper, when her bald head is, and when she has fetched her hair. */
const LEGS = 4;
const BALD = 13;
const HAIR_FETCHED = 19;

/** What `jarren` is like: in a hurry, whatever is in her way. */
export const JARREN_HABITS = {
  climbTakes: 24,
  leaves: {
    'left-heel': 1.5,
    'left-toe': 1.5,
    'left-tick': 1.5,
    'right-inseam': LEGS,
    'left-edge': LEGS,
    legs: LEGS,
    'left-dash': LEGS,
    'left-cuff': LEGS,
    'right-cuff': LEGS,
    'right-shoe': 7.5,
    'right-tick': 7.5,
    skin: BALD,
    lips: BALD,
    'left-eye': BALD,
    'right-eye': BALD,
    nose: BALD,
    brows: BALD,
    hair: HAIR_FETCHED,
  } satisfies Record<keyof typeof JARREN, number>,
  strolls: {
    speed: 0.07,
    trails: 0,
    kicks: true,
    stays: { from: 70, to: 150 },
    before: 150,
    after: 170,
  },
} satisfies Habits;

/** When either shoe of the fish is out of the paper, on the end of its leg, and its fin, and the rest of it. */
const FRONT_SHOE = 2;
const BACK_SHOE = 6.5;
const FIN = 14;
const FISH = 18;

/** What `fish-in-shoes` is like: it trudges, stopping for water, and stays wherever there may be room for that. */
export const FISH_IN_SHOES_HABITS = {
  climbTakes: 42,
  leaves: {
    'front-leg': FRONT_SHOE,
    'front-bow': FRONT_SHOE,
    'front-eyelet-1': FRONT_SHOE,
    'front-eyelet-2': FRONT_SHOE,
    'front-eyelet-3': FRONT_SHOE,
    'front-eyelet-4': FRONT_SHOE,
    'front-water': FRONT_SHOE,
    'back-leg': BACK_SHOE,
    'back-bow': BACK_SHOE,
    'back-eyelet-1': BACK_SHOE,
    'back-eyelet-2': BACK_SHOE,
    'back-eyelet-3': BACK_SHOE,
    'back-water': BACK_SHOE,
    fin: FIN,
    'ray-1': FIN,
    'ray-2': FIN,
    'ray-3': FIN,
    'ray-4': FIN,
    'ray-5': FIN,
    outline: FISH,
    eye: FISH,
    'eye-round-again': FISH,
    'eye-top': FISH,
    'eye-side': FISH,
    'eye-filled': FISH,
    'eye-light': FISH,
    'gill-1': FISH,
    'gill-2': FISH,
    'gill-3': FISH,
    'tail-mark-under-1': FISH,
    'tail-mark-under-2': FISH,
    'tail-mark-under-3': FISH,
    mouth: FISH,
    nostril: FISH,
    'small-eye': FISH,
    drop: FISH,
    'tail-mark-1': FISH,
    'tail-mark-2': FISH,
    'tail-mark-3': FISH,
    'scribble-1': FISH,
    'scribble-2': FISH,
    'scribble-3': FISH,
    'scribble-4': FISH,
    'scribble-5': FISH,
    'scribble-6': FISH,
    'scribble-7': FISH,
    'scribble-8': FISH,
    'gill-1-filled': FISH,
    'gill-2-filled': FISH,
    'gill-3-filled': FISH,
    'gill-1-below': FISH,
    'gill-1-dot': FISH,
    'gill-1-last': FISH,
  } satisfies Record<
    keyof typeof FISH_OUTLINED | keyof typeof FISH_FILLED_IN,
    number
  >,
  strolls: {
    speed: 0.04,
    trails: 0.14,
    stays: { from: 180, to: 280 },
    withinRooms: 3,
    before: 150,
    after: 105,
  },
} satisfies Habits;
