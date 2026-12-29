import { clamp01 } from '@/scene/shared/lib/ease';

import {
  type Act,
  blip,
  CROSS,
  FILLING,
  LAPS,
  POURS,
  shaken,
  SHAKES,
} from './cat-in-a-mug-idle';
import {
  during,
  type Gesture,
  gestured,
  HOLDING_ON,
  TUCKED,
} from './cat-in-a-mug-pose';

const { PI, sin, abs, floor } = Math;

/** Its hand up over the basin's lip, before it goes for the tap. */
const RAISED: Gesture = {
  elbow: [0, 720, -350],
  corner: [0, 1290, -355],
  hand: [0, 1290, -285],
  puff: [1, 1, 0],
};

/** Its hand on the knob of the tap, over the basin's lip, as it stands before one. */
const AT_TAP: Gesture = {
  elbow: [0, 720, -352],
  corner: [0, 1268, -362],
  hand: [0, 1270, -776],
  puff: [1, 1, 0],
};

const knocking = (t: number): number =>
  [4.6, 5, 5.4, 31.6, 32, 32.4].reduce((sum, at) => sum + blip(t, at, 0.36), 0);

/** The mug's hand at the stall's door, on its left, and on it. */
const KNOCK_ARM: Gesture = {
  elbow: [0, 690, -430],
  corner: [130, 960, -470],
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

/** What the mug is out for: to be full, and to be drunk from. */
export const THIRST = {
  // The mug's own idea. It holds the tap down until the basin runs over into it.
  fill: {
    pose(idle, t) {
      const pats = during(t, 74, 84);
      return gestured(
        idle,
        [1, TUCKED],
        [during(t, 1, 6), { nod: [0, -0.7, 0], eyes: [1, -1, 0.5] }],
        [during(t, 3.2, FILLING.shuts + 4.6, 1.8), RAISED],
        [during(t, 5, FILLING.shuts + 2.6, 1.8), AT_TAP],
        [during(t, 12, 34), { head: [40, 40, 60], eyes: [1.2, -0.9, -0.6] }],
        [during(t, 30, 82, 0.6), CROSS],
        [
          during(t, 31, 66, 0.8),
          {
            head: [30, idle.head[1] + 60, 118],
            nod: [0, 0.4, 0.34],
            eyes: [1.3, 0.8, 0.8],
            ...HOLDING_ON,
          },
        ],
        [
          during(t, SHAKES.fill, SHAKES.fill + SHAKES.lasts, 0.4),
          shaken(t - SHAKES.fill),
        ],
        [
          pats,
          {
            paw: [300 + 26 * abs(sin(PI * 1.4 * t)), 470, 35],
            lean: [-0.06, 0, 0],
            eyes: [0.45, 0, -0.5],
          },
        ],
      );
    },
    sounds: [
      ['creak', 6.4, 0.25],
      ['mew', 32, 0.8],
      ['mew', 41, 0.5],
      ['creak', FILLING.shuts, 0.25],
      ['rustle', SHAKES.fill, 0.5],
    ],
  },
  // Somebody has been in there a long time, and may be thirsty.
  knock: {
    pose(idle, t) {
      return gestured(
        idle,
        [during(t, 1, 8), { nod: [0, -0.7, 0], eyes: [1, -1, 0.3] }],
        [Math.max(during(t, 2.6, 7), during(t, 29.6, 34)), KNOCK_ARM],
        [clamp01(knocking(t)), { hand: [130, 960, -615] }],
        [Math.max(during(t, 9, 27, 1.8), during(t, 36, 52, 1.8)), LISTENING],
        // Here it is, then: the rim to the crack of the door.
        [
          during(t, 56, 76, 2.2),
          {
            lean: [0, -0.19 + 0.03 * sin(t * 1.5), 0],
            head: [40, idle.head[1] + 20, 96],
            nod: [0, -0.35, 0.2],
            eyes: [1.1, -1, 0.2],
          },
        ],
        // No.
        [
          during(t, 80, 94, 2),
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
        during(t, 8, 26, 2.4),
        during(t, 40, 54, 2.4),
        during(t, 66, 78, 2.4),
      );
      const beckons = Math.max(during(t, 27, 39), during(t, 55, 65));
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
            elbow: [70, 690, -455],
            corner: [190, 1020, -455],
            hand: [330, 1090 + 60 * sin(2 * PI * 0.9 * t), -350],
            thumb: [0.35 * sin(2 * PI * 0.9 * t), -0.94, 0],
            eyes: [1, 0, 0.6],
            ears: [0.5, 0.4, 0],
            puff: [1, 1, 0],
          },
        ],
        [
          during(t, 81, 90, 2),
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
      const { first, every, count } = LAPS;
      const turn = (t - first) / every;
      const isLapping = turn >= 0 && turn < count;
      const into = (turn - floor(turn)) * every;
      const dips = isLapping ? during(into, 0, every - 0.2, 0.7) : 0;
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
          during(t, 57, 82),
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
        [during(t, 2, 8), { nod: [0.5, 0, 0], eyes: [1, 0, -1] }],
        [during(t, 4, to + 6), { ...HOLDING_ON, ...CROSS }],
        [
          during(t, from - 5, to + 5, 5),
          {
            lean: [1.12, 0, 0],
            stance: [205, 0, 26],
            head: [-120, idle.head[1] + 20, 0],
            nod: [-0.75, 0, 0],
            eyes: [1.35, 0, 1],
          },
        ],
        [
          during(t, to, to + 2.4, 0.4),
          { stance: [205 + 18 * sin(2 * PI * 3 * t), 0, 26] },
        ],
        [
          during(t, SHAKES.pour, SHAKES.pour + SHAKES.lasts, 0.4),
          shaken(t - SHAKES.pour),
        ],
        [
          during(t, 38, 46, 2),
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
