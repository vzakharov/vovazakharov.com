import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';

import type { Stepped } from '../../../roam';
import { PER_UNIT } from '../../figure';
import {
  atEase,
  heldOn,
  idling,
  NO_HAIR_ASTIR,
  planted,
  type Posture,
  SHORTER,
  type Stance,
} from './posture';

/** Room sides it goes in two steps, and how high it picks its feet up. */
const STRIDES = 0.034;
const PICKS_UP = 0.007;
/** Room sides its feet go for a radian it turns on the spot. */
const TURNS = 0.022;

/** Its feet `gone` room sides into a way, `way` radians to the right of where it looks, at `pace` of its walk: one stands while the other is put forward. */
function stepping(
  gone: number,
  way: number,
  pace: number,
): readonly [Vec3, Vec3] {
  const reach = (STRIDES / 2) * Math.min(1, 2.5 * pace);
  const foot = (phase: number): Vec3 => {
    const into = phase - Math.floor(phase);
    const swing = clamp01(2 * into - 1);
    const along = into < 0.5 ? 0.5 - 2 * into : lerp(-0.5, 0.5, smooth(swing));
    const up = Math.sin(Math.PI * swing) * PICKS_UP * Math.min(1, 4 * pace);
    return [reach * along * Math.cos(way), up, reach * along * Math.sin(way)];
  };
  const phase = gone / STRIDES;
  return [foot(phase), foot(phase + 0.5)];
}

/** `stance` on its way, as far and as fast as `stepping` has it: down on the short leg at every second step. */
function limped(stance: Stance, gone: number, pace: number): Stance {
  // The second foot stands while the first is put forward.
  const bears = -Math.sin((2 * Math.PI * gone) / STRIDES);
  const hard = Math.min(1, 3 * pace);
  return {
    ...stance,
    hoisted: stance.hoisted - ((1 + bears) / 2) * hard * SHORTER * PER_UNIT,
    tilt: stance.tilt - 0.09 * bears * hard,
  };
}

/** How far it has `advanced` so far, in room sides, how many radians to the right of where it looks that goes, and how lively against its walk. */
type Gone = { advanced: number; slantwise: number; liveliness: number };

/** `stance` as such a way has it, and its feet. */
export const paced = (
  stance: Stance,
  { advanced, slantwise, liveliness }: Gone,
): { stance: Stance; steps: readonly [Vec3, Vec3] } => ({
  stance: limped(stance, advanced, liveliness),
  steps: stepping(advanced, slantwise, liveliness),
});

/** The same of `angle` radians turned where it stands. */
export const swivelledBy = (stance: Stance, angle: number, pace: number) =>
  paced(stance, {
    advanced: TURNS * Math.abs(angle),
    slantwise: 0,
    liveliness: 0.4 * pace,
  });

/** On its way somewhere at second `t`, looking about for whatever it has lost. */
export function walkingAt(at: Stepped, t: number): Posture {
  const { yaw, covered, swivelled, bears, briskness } = at;
  const isTurning = swivelled > 0;
  const gone = isTurning ? TURNS * swivelled : covered;
  const pace = isTurning ? 0.5 * briskness : briskness;
  const ease = atEase(t);
  const { stance, steps } = paced(
    { ...ease, nods: ease.nods - 0.04 * pace },
    { advanced: gone, slantwise: bears, liveliness: pace },
  );
  const astray = 0.2 * Math.sin(1.25 * t) * pace;
  const held = heldOn({ ...at, yaw: yaw + astray }, stance);
  return {
    held,
    gesture: idling(t),
    feet: planted(at, stance, steps),
    hairs: NO_HAIR_ASTIR,
  };
}
