import { type Act, BLOWS } from './cat-in-a-mug-idle';
import {
  during,
  easing,
  type Gesture,
  gestured,
  HANDLE_DOWN,
  HOLDING_ON,
  PAW_UP,
} from './cat-in-a-mug-pose';

const { PI, sin, abs } = Math;

/** The cat out as far as its neck goes, looking over there. */
const looking = (right: number): Gesture => ({
  head: [150, 120, 0],
  nod: [0.12, right, 0],
  ears: [0.9, 0.7, 0],
  eyes: [1.25, right, 0],
});

const GONE_UNDER: Gesture = { head: [0, -122, 0], ears: [-0.8, -0.9, 0] };

/** What the cat is out for: to be dry, to be out, and to sleep. */
export const CATS_WAYS = {
  // Backed in under the dryer, which it stands just low enough for.
  dry: {
    pose(idle, t, lasts) {
      const blown = during(t, BLOWS.from, BLOWS.to, 1.4);
      const wash = during(t, 48, lasts - 2);
      const flap = sin(2 * PI * 5.5 * t);
      return gestured(
        idle,
        [during(t, 1, 6), { nod: [-0.4, 0, 0], eyes: [1.2, 0, 1] }],
        [
          blown,
          {
            head: [0, 26, 14 * sin(t * 0.9)],
            nod: [-0.12, 0.3 * sin(t * 0.7), 0.16 * sin(t * 0.9)],
            ears: [
              -0.35 + 0.22 * flap,
              -0.3 - 0.2 * sin(2 * PI * 5.5 * t + 1),
              0,
            ],
            eyes: [0.05, 0, 0],
            puff: [1 + 0.2 * easing(t, BLOWS.from, 30), 1, 0.6],
          },
        ],
        // Still a cat: it puts right what has been blown about.
        [
          wash,
          {
            bend: [330, 760, 190],
            paw: [262, 930 + 52 * sin(2 * PI * 0.8 * t), 70],
            nod: [0.3, 0.15, 0.18 + 0.1 * sin(2 * PI * 0.8 * t)],
            ears: [-0.3 + 0.3 * sin(2 * PI * 0.8 * t), 0, 0],
            eyes: [0.1, 0, 0],
            puff: [1.2 - 0.2 * easing(t, 48, 62), 1, 1],
          },
        ],
      );
    },
    sounds: [
      ['pop', 5.8, 0.2],
      ['rustle', 12, 0.3],
      ['rustle', 24, 0.3],
      ['rustle', 36, 0.3],
    ],
  },
  // Anybody in there?
  peek: {
    pose: (idle, t, lasts) =>
      gestured(
        idle,
        [during(t, 1.5, 10, 1.6), looking(-0.5)],
        [during(t, 8.5, 17, 1.6), looking(0.5)],
        [
          during(t, 17, lasts - 1),
          { ears: [-0.4, -0.3, 0], eyes: [0.6, 0, -0.8] },
        ],
      ),
    sounds: [['mew', 6, 0.35]],
  },
  // The cat's own idea, and why one ear is so much longer than the other.
  escape: {
    pose(idle, t) {
      const tugs = during(t, 23, 38, 1);
      const pull = tugs * (110 + 55 * sin(2 * PI * 0.45 * (t - 23)));
      return gestured(
        idle,
        [during(t, 1, 12), { eyes: [1, 1, 0.4], ears: [0.7, 0.4, 0] }],
        [
          during(t, 4, 24, 1),
          { ...HANDLE_DOWN, eyes: [1, t % 4 < 2 ? 1 : -1, 0] },
        ],
        [during(t, 7, 39.3, 1.2), HOLDING_ON],
        [
          during(t, 11, 38.8, 0.45) * easing(t, 11, 21),
          {
            head: [70, 245, 150],
            nod: [0.1, 0.5, 0.3],
            ears: [0.8, 0, pull],
            eyes: [1.2, 1, 0.2],
          },
        ],
        // Not without the mug.
        [
          during(t, 22, 39, 0.8),
          {
            elbow: [0, 740, -480],
            eyes: [1.3, -1, 0.7],
            ears: [-0.8, 0, pull],
            puff: [1, 1, 2],
          },
        ],
        [during(t, 38.6, 53, 0.4), GONE_UNDER],
        [during(t, 46, 52), { eyes: [1.2, -1, 1] }],
        // There, there.
        [
          during(t, 46, 61, 2),
          {
            hand: [30, 1030 + 26 * abs(sin(PI * 0.8 * t)), -190],
            corner: [0, 1090, -470],
          },
        ],
      );
    },
    sounds: [
      ['scrape', 12, 0.25],
      ['mew', 24, 0.7],
      ['mew', 31, 0.9],
      ['pop', 38.7, 0.8],
      ['thud', 39, 0.4],
    ],
  },
  // Sat down on the floor, the ear stroked until the cat sleeps, and after.
  nap: {
    pose(idle, t, lasts) {
      const stroke = 0.5 - 0.5 * Math.cos((2 * PI * t) / 5);
      const breath = sin((2 * PI * t) / 5);
      const dream = during(t, lasts * 0.55, lasts * 0.55 + 6, 0.8);
      return gestured(
        idle,
        [during(t, 3, 9), PAW_UP],
        [during(t, 4, 8), { eyes: [0.05, 0, 0], nod: [-0.3, 0, 0] }],
        [during(t, 9, lasts - 1, 2.6), { stance: [0, 1, 0] }],
        [
          during(t, 13, lasts - 7, 6),
          {
            head: [16, -58 + 7 * breath, -8],
            nod: [0.18, 0, -0.16],
            eyes: [0.04, 0, 0],
            ears: [-0.12, -0.15 + 0.12 * stroke, 0],
          },
        ],
        [
          during(t, 15, lasts * 0.8, 2),
          {
            hand: [20, 1080 + 56 * stroke, -225 - 70 * stroke],
            corner: [0, 1130, -478],
          },
        ],
        [
          dream,
          {
            ears: [0.5 * sin(t * 17), 0.3 * sin(t * 13), 0],
            paw: [300, 480 + 16 * sin(t * 15), 40],
          },
        ],
      );
    },
    sounds: [
      ['thud', 11, 0.25],
      ['mew', 62, 0.2],
    ],
  },
} as const satisfies Record<string, Act>;
