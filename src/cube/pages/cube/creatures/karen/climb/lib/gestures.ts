import { clamp01, lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';

import {
  type Bearing,
  DRAWN_POSE,
  poseBetween,
  posed,
  STOOD,
  toeUp,
} from '../../figure';
import type { Off } from './places';

/** The seconds of the climb by which a foot is on the floor, each, and either leaves the paper for it. */
export const LEFT_FOOT = { leaves: 4.2, lands: 6.2 };
export const RIGHT_FOOT = { leaves: 7.5, lands: 9.6 };

/** When she heaves at her own head, which is stuck to the paper, and when it gives and she is on her feet. */
export const HEAVES = [10, 11.05, 12.1] as const;
const HEAVE_TAKES = 0.95;
export const HEAD_GIVES = 13;
export const ON_HER_FEET = 14.1;

/** When she is up in the air, turning round. */
export const HOPS_ROUND = { from: 15.3, to: 15.95 };

/** When she waits for her hair, which leaves the paper at the end of it, and is on her head. */
export const AWAITS = { from: 16.1, to: 18.9 };
export const HAIR_FLIES = { leaves: 19, lands: 20.3 };

/** 1 between `from` and `to`, `takes` seconds after the one and before the other. */
const whileOn = (t: number, from: number, to: number, takes: number): number =>
  smoothstep(from, from + takes, t) * (1 - smoothstep(to - takes, to, t));

/** How hard she heaves, 0 to 1: slowly out, and back at once. */
const heaving = (t: number): number =>
  Math.max(
    ...HEAVES.map((from) => {
      const share = ramp(t, from, from + HEAVE_TAKES);
      return smoothstep(0, 0.62, share) * (1 - smoothstep(0.72, 1, share));
    }),
  );

/** How much of her is off the paper at second `t` of the climb. */
export function offBy(t: number): Off {
  const given = ramp(t, HEAD_GIVES, ON_HER_FEET);
  return {
    left:
      0.14 * whileOn(t, 1.5, 4, 0.7) +
      smoothstep(LEFT_FOOT.leaves, LEFT_FOOT.lands, t),
    right: smoothstep(RIGHT_FOOT.leaves, RIGHT_FOOT.lands, t),
    arch: 0.22 * heaving(t) + 1 - (1 - given) ** 3,
    hair: ramp(t, HAIR_FLIES.leaves, HAIR_FLIES.lands),
  };
}

/** What her feet do until they are on the floor, each feeling for it with its toe. */
function feeling(t: number): Bearing {
  const left = smoothstep(LEFT_FOOT.lands - 0.5, LEFT_FOOT.lands, t);
  const wags = Math.sin(7.5 * (t - 1.5)) * whileOn(t, 1.5, 6, 0.5);
  const right = whileOn(t, RIGHT_FOOT.leaves, RIGHT_FOOT.lands, 0.6);
  return posed(poseBetween(DRAWN_POSE, STOOD, left), {
    leftTip: 0.42 * wags,
    rightTip: right * (0.5 + 0.3 * Math.sin(8 * (t - RIGHT_FOOT.leaves))),
    leftTurn: 0.3 * Math.sin(3.1 * (t - 1.5)) * whileOn(t, 1.5, 4, 0.5),
  });
}

/** What the rest of her does, whichever way she is going: off the paper with a crouch, and round in the air. */
const sprung = (t: number): Array<Partial<Bearing>> => {
  const crouch = heaving(t) + whileOn(t, HEAD_GIVES, ON_HER_FEET + 0.5, 0.45);
  const hop = Math.sin(Math.PI * ramp(t, HOPS_ROUND.from, HOPS_ROUND.to));
  const gathers =
    whileOn(t, HOPS_ROUND.from - 0.3, HOPS_ROUND.from + 0.1, 0.18) +
    whileOn(t, HOPS_ROUND.to - 0.05, AWAITS.from, 0.07);
  return [
    { hipsUp: -70 * crouch, bow: 0.16 * crouch },
    { hipsUp: 170 * hop - 46 * gathers, leftUp: 150 * hop, rightUp: 150 * hop },
    { leftTip: 0.45 * hop, rightTip: 0.45 * hop, brow: 30 * hop },
  ];
};

/** How she holds herself at second `t` of the climb, on her way out. */
export function outward(t: number): Bearing {
  const bare = whileOn(t, 14.3, HOPS_ROUND.from + 0.1, 0.35);
  const wearing = whileOn(t, HAIR_FLIES.lands - 0.05, 22.6, 0.25);
  const shaken = t - HAIR_FLIES.lands;
  const shakes = wearing * Math.sin(11 * shaken) * Math.exp(-0.9 * shaken);
  const catches = whileOn(t, HAIR_FLIES.leaves, HAIR_FLIES.lands + 0.3, 0.4);
  return posed(
    feeling(t),
    ...sprung(t),
    // Up at where there is no hair, and about for it.
    {
      nod: -0.34 * bare,
      turn: 0.8 * bare * Math.sin(5.2 * (t - 14.3)),
      brow: 50 * bare,
      gape: bare,
    },
    { nod: -0.3 * catches, stretch: 34 * catches, gape: 0.8 * catches },
    {
      turn: 0.55 * shakes,
      tilt: 0.16 * shakes,
      swing: -150 * shakes,
      fly: 60 * Math.abs(shakes),
      lids: whileOn(t, HAIR_FLIES.lands, 22.3, 0.3),
    },
    // And her chin up.
    {
      nod: -0.16 * whileOn(t, 22, 24, 0.5),
      brow: 24 * whileOn(t, 22, 24, 0.5),
    },
  );
}

/** When each of her feet taps with nobody over it, on her way back, in seconds before dawn. */
const ALONE = { from: 9.7, to: 12.7 };

/** How she holds herself on her way back, `t` seconds before dawn. */
export function inward(t: number): Bearing {
  // Down with her head, and up with it: that is how hair is thrown.
  const bends = whileOn(t, HAIR_FLIES.lands - 0.1, 21.4, 0.45);
  const throws = whileOn(t, HAIR_FLIES.leaves, HAIR_FLIES.lands + 0.1, 0.35);
  const bald = whileOn(t, HOPS_ROUND.to, HAIR_FLIES.leaves, 0.4);
  const sits = whileOn(t, HEAD_GIVES, HOPS_ROUND.from, 0.5);
  const alone = whileOn(t, ALONE.from, ALONE.to, 0.3);
  const beat = (t * 2.4) % 2;
  const taps = (nth: number) =>
    0.34 * alone * Math.sin(Math.PI * clamp01(beat - nth)) ** 2;
  return posed(
    feeling(t),
    ...sprung(t),
    {
      nod: 0.5 * bends,
      bow: 0.3 * bends,
      hipsAhead: -150 * bends,
      hipsUp: -40 * bends,
      swing: 50 * bends,
    },
    { nod: -0.44 * throws, bow: -0.14 * throws, stretch: 30 * throws },
    {
      nod: -0.2 * bald,
      lids: bald,
      tilt: 0.16 * bald * Math.sin(2 * t),
      turn: 0.3 * bald * Math.sin(4.4 * t),
    },
    // Her chin in her collar, if she had one, for her head to fit.
    { lids: sits, nod: 0.2 * sits, hipsUp: -40 * sits },
    toeUp('left', taps(0)),
    toeUp('right', taps(1)),
  );
}

/** How far round she is to her sheet, from her back to it to her face. */
export const facingSheet = (t: number): number =>
  lerp(0, 1, smoothstep(HOPS_ROUND.from, HOPS_ROUND.to, t));
