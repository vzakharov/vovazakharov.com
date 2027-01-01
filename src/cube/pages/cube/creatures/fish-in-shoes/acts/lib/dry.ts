import { lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';

import type { Standing } from '../../../roam';
import {
  type Gesture,
  gestured,
  type Stance,
  swayed,
  upAndBack,
} from '../../figure';
import { type Being, soleAt, tippedBy } from './being';
import { atBow, footOn, PUT_AHEAD } from './bows';

/** One thing it does where it stands at `at`: `being` is it as it stands there, and `t` how many seconds into it it is. */
export type Act = (being: Being, at: Standing, t: number) => Being;

/** A shoe held up to its mouth with its foot in it: where that is from where it stands. */
const TO_MOUTH = [158, 176, -12] as const;

/** Its nose in its own shoe. */
const DRINKING: Gesture = {
  hips: [-14, 4, 10],
  lean: [0.16, 0.05, 0],
  spine: [-0.12, 0, 0.12],
  eyes: [0.22, 0, -0.4],
};
/** Out of breath: what it does with its mouth and its gills whenever it stops. */
const GASPING: Gesture = {
  eyes: [1.06, -0.3, 0.5],
  mouth: [0, 0.75, 1],
  lean: [-0.1, 0, 0],
};

/** `stance` gasping, `much` of 1, twice in three seconds. */
const gasping = (stance: Stance, much: number, t: number): Stance =>
  gestured(stance, [much * (0.55 + 0.45 * Math.sin(4.2 * t)), GASPING]);

/** When in a `sip` its nose is in its shoe. */
export const SIPS = { from: 3.1, to: 6.6 };

/** A breath of the water in its own shoe, held up to its mouth on the end of its leg. */
export const sip: Act = (being, at, t) => {
  const { from, to } = SIPS;
  const up = smoothstep(1.3, from, t) * (1 - smoothstep(to, 8.2, t));
  const drinks = upAndBack(t, from - 0.2, to + 0.2, 0.5);
  const gulps = Math.sin(7 * (t - from));
  const foot = soleAt(at, 'front', [
    TO_MOUTH[0] * smoothstep(0, 0.8, up),
    TO_MOUTH[1] * up,
    TO_MOUTH[2] * up,
  ]);
  const gasps = upAndBack(t, 0, 2.6, 0.6);
  const stance = swayed(
    gestured(gasping(being.holds, gasps, t), [drinks, DRINKING]),
    {
      hips: [0, -5 * up, 14 * up],
      lean: [0, 0.05 * up, 0],
      mouth: [0, 0.3 * drinks * (1 + gulps), 0.45 * drinks * (1 - gulps)],
      spine: [0, 0.25 * drinks * Math.sin(2.1 * t), 0],
    },
  );
  const { front, back } = being.shoes;
  return {
    ...being,
    holds: stance,
    feet: { ...being.feet, front: { ...foot, tips: -0.42 * drinks } },
    shoes: {
      back,
      front: {
        ...front,
        filledUp: 1 - 0.18 * drinks * (1 + 0.6 * gulps),
        sloshes: -0.3 * drinks + 0.06 * up * Math.sin(8 * t),
      },
    },
  };
};

/** The seconds of a `spill` at which it treads on its own lace, its water is out on the floor, it drinks that up, and spits it out again into its shoe; and then it ties the bow. */
export const SPILLS = {
  slips: 1.4,
  treads: 2.6,
  spilt: 3.9,
  sucks: 13,
  sucked: 19.5,
  spits: 23.6,
  spat: 26,
  ties: 29,
};

const LURCHING: Gesture = {
  hips: [70, -26, 0],
  lean: [0.62, 0.18, 0],
  spine: [0, 0.5, 0.5],
  eyes: [1.15, 0.6, -0.6],
  mouth: [0, 0.9, 0.3],
};
const LOOKING_DOWN: Gesture = {
  lean: [0.42, 0, 0],
  spine: [0.06, 0, 0.1],
  eyes: [0.72, 0.8, -1],
};
const AT_FLOOR: Gesture = {
  hips: [122, -24, 0],
  lean: [1.04, 0, 0],
  spine: [0, 0, 0.1],
  eyes: [0.6, 0.4, -1],
};
const SPITTING: Gesture = { ...DRINKING, eyes: [1, 0, -0.5] };

/** It treads on its own lace, and slops the water out of its shoe; and then it has it back off the floor, in its mouth, every drop. */
export const spill: Act = (being, at, t) => {
  const { slips, treads, spilt, sucks, sucked, spits, spat, ties } = SPILLS;
  const undone = atBow(being, 'front', { opens: -Infinity, ties }, t);
  const { front, back } = being.shoes;
  const lurches =
    smoothstep(treads, spilt - 0.5, t) * (1 - smoothstep(4.4, 6, t));
  const bends =
    smoothstep(sucks - 2, sucks, t) * (1 - smoothstep(sucked, 21.4, t));
  const lifts =
    smoothstep(21.6, spits - 0.3, t) * (1 - smoothstep(spat, 27.6, t));
  const blinks = upAndBack(t, 8, 8.4, 0.16) + upAndBack(t, 8.9, 9.3, 0.16);
  const sips = Math.sin(8 * t);
  const out = ramp(t, treads + 0.3, spilt) - ramp(t, spits, spat);
  const gone = smoothstep(sucks, sucked, t);
  const stance = swayed(
    gestured(
      t < ties ? being.holds : undone.holds,
      [lurches, LURCHING],
      [upAndBack(t, 5.6, 12, 1.2), LOOKING_DOWN],
      [bends, AT_FLOOR],
      [lifts, SPITTING],
    ),
    {
      eyes: [-0.9 * blinks, 0, 0],
      mouth: [
        0,
        0.35 * bends * (1 + sips) + 0.7 * upAndBack(t, spits, spat, 0.3),
        0.5 * bends * (1 - sips) + 0.3 * lifts,
      ],
      spine: [0, 0.3 * lurches * Math.sin(11 * t), 0],
    },
  );
  const held = footOn(
    at,
    'front',
    [
      [treads, [0, 0, 0]],
      [spilt, [38, 0, 0]],
      [21.6, [38, 0, 0]],
      [spits - 0.3, TO_MOUTH],
      [spat, TO_MOUTH],
      [27.8, [PUT_AHEAD, 0, 0]],
      [35, [PUT_AHEAD, 0, 0]],
      [36.4, [0, 0, 0]],
    ],
    t,
  );
  const behind = footOn(
    at,
    'back',
    [
      [slips, [0, 0, 0]],
      [(slips + treads) / 2, [60, 34, -6]],
      [treads, [118, 0, -10]],
      [4.8, [118, 0, -10]],
      [5.5, [60, 24, 0]],
      [6.2, [0, 0, 0]],
    ],
    t,
  );
  return {
    ...undone,
    holds: stance,
    feet: { front: tippedBy(held, 0.5 * lurches), back: behind },
    shoes: {
      back: { ...back, sloshes: 0.2 * lurches * Math.sin(9 * t) },
      front: {
        ...undone.shoes.front,
        tied: t < ties ? 1 - smoothstep(0, slips, t) : undone.shoes.front.tied,
        filledUp: 1 - 0.9 * out,
        sloshes: front.sloshes + 0.5 * lurches,
      },
    },
    pool:
      t < treads + 0.3 || gone >= 1
        ? null
        : {
            ahead: 226,
            right: -44,
            wide:
              88 * Math.sqrt(ramp(t, treads + 0.3, spilt + 1.2)) * (1 - gone),
          },
  };
};

/** The seconds of a `flop` at which it goes over and is down, its tail claps on the floor, and it is up again. */
export const FLOPS = {
  goes: 2,
  down: 3.3,
  claps: [5.4, 6.7, 7.9, 11.2, 12.2],
  rises: 15,
  up: 18,
};

/** On its right side, its blind one: its face is to the ceiling. */
const LYING: Gesture = {
  hips: [0, -143, 62],
  lean: [0, 1.46, 0],
  eyes: [1.08, 0, 0.3],
  swims: [0, 0.5, 0.3],
};

/** Over on its side, as fish lie, and as fish do there. */
export const flop: Act = (being, at, t) => {
  const { goes, down, claps, rises, up } = FLOPS;
  const falls = ramp(t, goes, down) ** 2;
  const lies = falls * (1 - smoothstep(rises, up, t));
  const clap = claps.reduce(
    (sum, lands) =>
      sum +
      smoothstep(lands - 0.55, lands - 0.2, t) *
        (1 - ramp(t, lands - 0.14, lands)),
    0,
  );
  const bounce = upAndBack(t, down, down + 0.5, 0.2);
  const totters = upAndBack(t, 0, goes + 0.4, 0.8) * Math.sin(5 * t);
  const shakes = upAndBack(t, up, up + 1.9, 0.4) * Math.sin(20 * t);
  const wheezes = Math.max(upAndBack(t, 0, 2.6, 0.5), lies);
  const stance = swayed(
    gestured(gasping(being.holds, 0.9 * wheezes, t), [lies, LYING]),
    {
      hips: [0, 24 * clap + 12 * bounce, 0],
      lean: [0, 0.08 * totters + 0.05 * shakes, 0],
      // What is to its left is up, as it lies.
      spine: [-0.45 * clap, -1.15 * clap + 0.35 * shakes, 0],
      eyes: [-0.9 * upAndBack(t, 13, 14.2, 0.4) * lies, 0, 0],
    },
  );
  const slid = 92 * lies;
  return {
    ...being,
    holds: stance,
    knees: lerp(being.knees, 0, lies),
    feet: {
      front: soleAt(at, 'front', [0, 0, -slid]),
      back: soleAt(at, 'back', [0, 0, -slid]),
    },
    shoes: {
      front: { ...being.shoes.front, sloshes: 0.2 * clap },
      back: { ...being.shoes.back, sloshes: -0.2 * clap },
    },
  };
};
