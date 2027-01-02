import { clamp, lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import { shortTurn } from '@/cube/shared/lib/turn';
import { blended, type Vec3 } from '@/cube/entities/world';

import { gapBetween, type Standing } from '../../../roam';
import {
  FISH_PER_UNIT,
  type Foot,
  type Leg,
  type OfLeg,
  STANCE_DRAWN,
  swayed,
} from '../../figure';
import { atStand, type Being, soleAt, tippedBy } from './being';

/** Seconds from one of its steps to the next, or nearly, a room being gone through in so many whole steps. */
export const STEPS_EVERY = 1.3;

/** The shares of a step at which the heel of the foot behind is as high as it goes, its toe leaves the floor, and it is down ahead. */
const STEP = { heelUp: 0.3, leaves: 0.36, lands: 0.9 };

/** How far a foot is tipped over its toe as that leaves the floor, as it was drawn, and back on its heel as it comes down; and how high it is carried, in the sheet's units. */
const TIPPED = { over: 0.6, back: -0.22 };
const PICKS_UP = 26;

/** One who goes about: where that is at any second, and on which step by then, counted from dusk. */
export type Gone = {
  at: (second: number) => Standing;
  beats: { at: (second: number) => number; of: (beat: number) => number };
};

/** Which foot takes the `nth` step. */
const legFor = (nth: number): Leg =>
  ((nth % 2) + 2) % 2 === 0 ? 'front' : 'back';

const isStillBetween = (a: Standing, b: Standing): boolean =>
  gapBetween(a, b) < 2e-3 && Math.abs(shortTurn(b.yaw - a.yaw)) < 0.03;

/** One step of it: which foot, where that is taken up from and put down, the other staying where it is. */
type Step = OfLeg & Record<'was' | 'now' | 'next', Standing>;

const stepOf = ({ at, beats }: Gone, nth: number): Step => ({
  ofLeg: legFor(nth),
  was: at(beats.of(nth - 0.5)),
  now: at(beats.of(nth + 0.5)),
  next: at(beats.of(nth + 1.5)),
});

/** What it puts down its foot on by the end of the `nth` step since dusk, and when; null where it stays where it is. */
export function footfall(
  gone: Gone,
  nth: number,
): { leg: Leg; foot: Foot; lands: number } | null {
  const { ofLeg: leg, was, next } = stepOf(gone, nth);
  if (isStillBetween(was, next)) return null;
  const lands = gone.beats.of(nth + STEP.lands);
  return { leg, foot: soleAt(next, leg), lands };
}

/** The foot of a step that is under way, so far `into` it. */
function stepping({ ofLeg: leg, was, next }: Step, into: number): Foot {
  const [from, to] = [soleAt(was, leg), soleAt(next, leg)];
  const heel = smooth(ramp(into, 0, STEP.heelUp));
  const swing = ramp(into, STEP.leaves, STEP.lands);
  const carried = smooth(swing);
  const tips = lerp(
    TIPPED.over * heel,
    TIPPED.back,
    smooth(ramp(swing, 0, 0.7)),
  );
  const at = blended(from.at, to.at, carried);
  const up = PICKS_UP * FISH_PER_UNIT * Math.sin(Math.PI * swing);
  const foot: Foot = {
    at: [at[0], at[1] + up, at[2]],
    yaw: from.yaw + shortTurn(to.yaw - from.yaw) * carried,
    tips: 0,
    hangs: 0,
  };
  return tippedBy(
    foot,
    tips * (1 - smooth(ramp(into, 0.82, STEP.lands + 0.04))),
  );
}

/** Seconds its tail is behind the rest of it in a turn, and its head before it. */
const LAGS = { tail: 1.7, head: 0.9 };

/** How its back is bent by the way it goes: its tail still where it came from, and its head where it is going. */
function bentBy({ at }: Gone, now: number): Vec3 {
  const { yaw } = at(now);
  return [
    clamp(shortTurn(at(now + LAGS.head).yaw - yaw), -0.45, 0.45),
    clamp(shortTurn(yaw - at(now - LAGS.tail).yaw), -1.5, 1.5),
    0,
  ];
}

/** It on its way, or standing between two things it does, at second `now`. */
export function trudging(gone: Gone, now: number): Being {
  const beat = gone.beats.at(now);
  const nth = Math.floor(beat);
  const into = beat - nth;
  const here = gone.at(now);
  const being = atStand(here);
  const step = stepOf(gone, nth);
  const [turned, bent] = bentBy(gone, now);
  // At how much of its walk it is: a pace is a stride of that whether it is long or turned.
  const far =
    gapBetween(step.was, step.next) +
    0.04 * Math.abs(shortTurn(step.next.yaw - step.was.yaw));
  const pace = Math.min(1, far / 0.12);
  const rocks = Math.sin(Math.PI * (beat + 0.35));
  const dips = Math.cos(2 * Math.PI * (into - 0.05));
  const tired = Math.sin(now * 1.9);
  const stance = swayed(STANCE_DRAWN, {
    hips: [6 * pace, pace * (-9 - 7 * dips), 7 * pace * rocks],
    lean: [0.05 * pace + 0.035 * pace * dips, 0.075 * pace * rocks, 0],
    spine: [turned, bent + 0.22 * pace * rocks + 0.05 * tired, 0.06 * tired],
    swims: [0, 0.16 * pace, -0.25 * pace * rocks],
    eyes: [-0.18, 0, -0.25],
    mouth: [0, 0.1 * (1 + tired) * (1 - pace), 0.16 * (1 + tired)],
  });
  const isStill = isStillBetween(step.was, step.next);
  const other = step.ofLeg === 'front' ? 'back' : 'front';
  const sloshes = 0.13 * pace * Math.sin(2 * Math.PI * (beat * 0.5 + 0.1));
  const { shoes, feet } = being;
  return {
    ...being,
    holds: stance,
    knees: 14 - 8 * pace,
    feet: isStill
      ? feet
      : {
          ...feet,
          [step.ofLeg]: stepping(step, into),
          [other]: soleAt(step.now, other),
        },
    shoes: {
      front: { ...shoes.front, sloshes },
      back: { ...shoes.back, sloshes: -sloshes },
    },
  };
}
