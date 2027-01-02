import { lerp } from '@/scene/shared/lib/ease';

import { roll, rollWith } from '@/dice/shared/roll';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { plantedWord, type Posed, type Spotted } from '@/cube/entities/world';

import { hump } from './ease';
import type { Input } from './step';

/**
 * A foot that did not come down quite level: which way the body went with it,
 * 1 to its right and -1 to its left, how far of the most it can, and how many
 * seconds ago.
 */
export type Slip = { leansTo: 1 | -1; howBad: number; slidFor: number };

/** The slips a body has not yet got over, which add up. */
export type WithSlips = { slips: readonly Slip[] };

/** How many places to put a foot there are along a room's side: one every 30 cm or so. */
const FOOTHOLDS = 16;

const Footholds = roll.struct({
  foothold: roll.over(
    roll.key({
      n: roll.int,
      x: roll.big,
      y: roll.big,
      east: roll.int,
      south: roll.int,
    }),
    roll.struct({
      gives: roll.uniform(0, 1),
      size: roll.uniform(0, 1),
      side: roll.pick(2),
    }),
  ),
});

const footholds = rollWith(Footholds, plantedWord);

const Lurches = roll.struct({
  lurch: roll.over(
    roll.key({ line: roll.int, nthStretch: roll.int }),
    roll.uniform(0, 1),
  ),
});

const lurches = rollWith(Lurches, plantedWord);

/** The share of such places the worst bend throws somebody at. */
const LURCHES = 0.6;

/**
 * What a track does to a walk and to a run: the share of its footholds a foot
 * slides off, how bad that is at the least and the most, and how bad a step
 * that is only uneven can be.
 */
const GAITS = {
  walking: { slides: 1 / 30, sliding: [0.35, 0.6], uneven: 0.08 },
  running: { slides: 1 / 7, sliding: [0.6, 1], uneven: 0.2 },
} as const;

/** Whether the foot slid, and did not just come down crooked. */
export const isSliding = ({ howBad }: Slip): boolean =>
  howBad >= GAITS.walking.sliding[0];

/**
 * What comes of a footfall on a track at `at`, the sleeper there doing the same
 * to everyone who steps on it. A body whose foot slides already has no other to
 * slide on.
 */
export function slipAt(
  { n, x, y, u, v }: Spotted,
  isRunning: boolean,
  slips: readonly Slip[],
): Slip {
  const { gives, size, side } = footholds.foothold.at({
    n,
    x,
    y,
    east: Math.floor(u * FOOTHOLDS),
    south: Math.floor(v * FOOTHOLDS),
  });
  const gait = GAITS[isRunning ? 'running' : 'walking'];
  const [least, most] = gait.sliding;
  const slides = gives < gait.slides && !slips.some((slip) => isSliding(slip));
  return {
    leansTo: side === 1 ? 1 : -1,
    howBad: slides ? lerp(least, most, size) : gait.uneven * size,
    slidFor: 0,
  };
}

/**
 * What comes of a carriage riding into the `stretch` of its line with whoever
 * stands in it thrown `howHard` to one side, from 0 to 1: a slip, or nothing
 * where they keep their feet, the same there for everybody in it.
 */
export function lurchAt(
  [line, nthStretch]: readonly [line: number, stretch: number],
  howHard: number,
  leansTo: Slip['leansTo'],
): Slip | null {
  const gives = lurches.lurch.at({ line, nthStretch }) < LURCHES * howHard;
  return gives ? { leansTo, howBad: lerp(0.45, 1, howHard), slidFor: 0 } : null;
}

/** Seconds from a foot giving to the body being level again. */
export const SLIP_TIME = 0.95;

/** `slips` after `dt` seconds more, but those it is over. */
export const slipsAfter = (slips: readonly Slip[], dt: number): Slip[] =>
  slips
    .map((slip) => ({ ...slip, slidFor: slip.slidFor + dt }))
    .filter(({ slidFor }) => slidFor < SLIP_TIME);

/** How far the worst slip tips the head, in radians. */
const MOST_TIPPED = 0.1;
/** How far past level the body throws itself to get its balance back, of how far it went. */
const THROWN_BACK = 0.35;
/** The share of the eye's height the worst slip takes off it. */
const MOST_SUNK = 0.07;
/** The share of its pace the worst slip costs a body at its worst. */
const MOST_HELD = 0.65;

/** Radians `slips` tip the head by, clockwise about its gaze. */
export function slipTip(slips: readonly Slip[]): number {
  let tipped = 0;
  for (const { leansTo, howBad, slidFor } of slips) {
    const over = hump(slidFor, [0, 0.15, 0.2, 0.5]);
    const back = hump(slidFor, [0.3, 0.55, 0.6, SLIP_TIME]);
    tipped += MOST_TIPPED * leansTo * howBad * (over - THROWN_BACK * back);
  }
  return tipped;
}

/** `body`'s eye moved up by `ways`, 1 or -1, of what its slips take off its height. */
function eyeMoved<B extends WithSlips & Posed>(body: B, ways: 1 | -1): B {
  const { pose, slips } = body;
  let share = 0;
  for (const { howBad, slidFor } of slips) {
    share += MOST_SUNK * howBad * hump(slidFor, [0, 0.15, 0.25, 0.7]);
  }
  const eyeAbove = pose.eyeAbove + ways * share * EYE_HEIGHT * pose.scale;
  return { ...body, pose: { ...pose, eyeAbove } };
}

/** A level `body` with its eye as low as its slips have it, whatever it is doing. */
export const sunk = <B extends WithSlips & Posed>(body: B): B =>
  eyeMoved(body, -1);

/** What `sunk` was made of. */
export const raised = <B extends WithSlips & Posed>(body: B): B =>
  eyeMoved(body, 1);

/** `input` at the pace such slips leave a body. */
export function heldBack(input: Input, { slips }: WithSlips): Input {
  const { walk, strafe } = input;
  let pace = 1 / Math.max(1, Math.hypot(walk, strafe));
  for (const { howBad, slidFor } of slips) {
    pace *= 1 - MOST_HELD * howBad * hump(slidFor, [0, 0.12, 0.35, 0.75]);
  }
  return { ...input, walk: pace * walk, strafe: pace * strafe };
}
