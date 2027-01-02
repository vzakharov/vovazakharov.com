import { amid, clamp01 } from '@/scene/shared/lib/ease';

import { type Gesture, gestured, HOLDING_ON } from '../../figure';
import { LAPPED_UP, POURS } from '../../night';
import { type Act, blip, CROSS, shaken, SHAKES } from './idle';

const { PI, sin, floor } = Math;

const knocking = (t: number): number =>
  [4.6, 5, 5.4, 31.6, 32, 32.4].reduce((sum, at) => sum + blip(t, at, 0.36), 0);

/** The mug's hand at the stall's door, on its left, and on it. */
const KNOCK_ARM: Gesture = {
  lower: [0, 690, -430],
  upper: [130, 960, -470],
  hand: [130, 960, -560],
  thumb: [0.3, -0.8, 0],
  puff: [1, 1, 0],
};
/** The big ear to that door, and the hand behind it, as it was drawn. */
const LISTENING: Gesture = {
  lean: [0, -0.12, 0],
  head: [20, 40, -96],
  nod: [0, -0.2, -0.26],
  ears: [0.7, 0.5, 0],
  eyes: [0.75, -1, 0.7],
};

/** What the mug is out for once it is full: to be drunk from. */
export const THIRST = {
  // Somebody has been in there a long time, and may be thirsty.
  knock: {
    pose(idle, t) {
      return gestured(
        idle,
        [amid(t, 1, 8), { nod: [0, -0.7, 0], eyes: [1, -1, 0.3] }],
        [Math.max(amid(t, 2.6, 7), amid(t, 29.6, 34)), KNOCK_ARM],
        [clamp01(knocking(t)), { hand: [130, 960, -615] }],
        [Math.max(amid(t, 9, 27, 1.8), amid(t, 36, 52, 1.8)), LISTENING],
        // Here it is, then: the rim to the crack of the door.
        [
          amid(t, 56, 76, 2.2),
          {
            lean: [0, -0.19 + 0.03 * sin(t * 1.5), 0],
            head: [40, idle.head[1] + 20, 96],
            nod: [0, -0.35, 0.2],
            eyes: [1.1, -1, 0.2],
          },
        ],
        // No.
        [
          amid(t, 80, 94, 2),
          {
            nod: [0.3, 0.1, 0],
            ears: [-0.5, -0.5, 0],
            eyes: [0.5, 0, -1],
          },
        ],
      );
    },
    sounds: [
      ['knock', 4.5, 0.6],
      ['knock', 31.5, 0.8],
      ['mew', 57.5, 0.45],
    ],
  },
  // To whoever may come in: the cat leans out of the way of it, and is beckoned with.
  offer: {
    pose(idle, t) {
      const bows = Math.max(
        amid(t, 8, 26, 2.4),
        amid(t, 40, 54, 2.4),
        amid(t, 66, 78, 2.4),
      );
      const beckons = Math.max(amid(t, 27, 39), amid(t, 55, 65));
      return gestured(
        idle,
        [
          bows,
          {
            lean: [0.19, 0, 0],
            head: [-60, idle.head[1] + 20, 96],
            nod: [0.05, -0.25, 0.25],
            eyes: [1.15, 0, 0.7],
          },
        ],
        [
          beckons,
          {
            lower: [70, 690, -455],
            upper: [190, 1020, -455],
            hand: [330, 1090 + 60 * sin(2 * PI * 0.9 * t), -350],
            thumb: [0.35 * sin(2 * PI * 0.9 * t), -0.94, 0],
            eyes: [1, 0, 0.6],
            ears: [0.5, 0.4, 0],
            puff: [1, 1, 0],
          },
        ],
        [
          amid(t, 81, 90, 2),
          { nod: [0.3, 0, 0], ears: [-0.6, -0.5, 0], eyes: [0.5, 0, -1] },
        ],
      );
    },
    sounds: [
      ['mew', 28, 0.7],
      ['mew', 56, 0.5],
    ],
  },
  // The cat has it, since nobody else will.
  drink: {
    pose(idle, t) {
      const { first, every, count } = LAPPED_UP;
      const turn = (t - first) / every;
      const isLapping = turn >= 0 && turn < count;
      const into = (turn - floor(turn)) * every;
      const dips = isLapping ? amid(into, 0, every - 0.2, 0.7) : 0;
      const hiccup = [59, 64.5, 68].reduce(
        (sum, at) => sum + blip(t, at, 0.5),
        0,
      );
      return gestured(
        idle,
        [
          dips,
          {
            head: [104, idle.head[1] - 12 + 12 * sin(2 * PI * 3 * t), 0],
            nod: [0.95 + 0.08 * sin(2 * PI * 3 * t), 0, 0],
            ears: [0.1, 0.1, 0],
            eyes: [0.35, 0, -1],
          },
        ],
        [
          amid(t, 57, 82),
          {
            paw: [312 + 14 * sin(t * 3), 470, 35],
            eyes: [0.4, 0, 0],
          },
        ],
        [
          clamp01(hiccup),
          {
            stance: [34, 0, 0],
            head: [0, 60, 0],
            ears: [1, 1, 0],
            eyes: [1.35, 0, 0.6],
          },
        ],
      );
    },
    sounds: [
      ['pop', 58.9, 0.25],
      ['pop', 64.4, 0.2],
      ['pop', 67.9, 0.2],
      ['mew', 74, 0.4],
    ],
  },
  // Nobody wants it. Down the drain.
  pour: {
    pose(idle, t) {
      const { from, to } = POURS;
      return gestured(
        idle,
        [amid(t, 2, 8), { nod: [0.5, 0, 0], eyes: [1, 0, -1] }],
        [amid(t, 4, to + 6), { ...HOLDING_ON, ...CROSS }],
        [
          amid(t, from - 5, to + 5, 5),
          {
            lean: [1.12, 0, 0],
            stance: [205, 0, 26],
            head: [-120, idle.head[1] + 20, 0],
            nod: [-0.75, 0, 0],
            eyes: [1.35, 0, 1],
          },
        ],
        [
          amid(t, to, to + 2.4, 0.4),
          { stance: [205 + 18 * sin(2 * PI * 3 * t), 0, 26] },
        ],
        [
          amid(t, SHAKES.pour, SHAKES.pour + SHAKES.lasts, 0.4),
          shaken(t - SHAKES.pour),
        ],
        [
          amid(t, 38, 46, 2),
          { ears: [-0.7, -0.5, 0], eyes: [0.5, 1, 0], nod: [0, 0.6, 0] },
        ],
      );
    },
    sounds: [
      ['mew', 9, 0.8],
      ['scrape', 12, 0.2],
      ['rustle', SHAKES.pour, 0.6],
    ],
  },
} as const satisfies Record<string, Act>;
