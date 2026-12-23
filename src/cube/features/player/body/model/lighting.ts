import { minus, times, type Vec3 } from '@/cube/entities/world';

import { bearing, footOf, gazeAt, mixed } from './arm';
import { NO_CUES } from './cue';
import { rise } from './ease';
import type { Acting, Player } from './player';
import type { Input } from './step';

type Lighting = Acting<'lighting'>;

/** Seconds the flame takes to the mannequin, and back. */
const CARRY_TIME = 0.6;
/** Seconds the flame is held to the mannequin at the least, answered or not. */
const HELD_TO = 0.5;

/** How high on a mannequin the flame is put, and how far this side of its middle. */
const CHEST = { up: 0.235, off: 0.03 };

/** The `player` putting its lit match to the mannequin whose feet are at `feet`. */
export function putTo(player: Player, feet: Vec3): Lighting {
  const { pose } = player;
  const { away } = bearing(pose, footOf(feet));
  const [east, , south] = minus(feet, [pose.u, 0, pose.v]);
  const [u, , v] = minus(
    feet,
    times([east, 0, south], CHEST.off / Math.max(away, CHEST.off)),
  );
  const to: Vec3 = [u, CHEST.up, v];
  const { yaw, elevation } = pose;
  return {
    ...player,
    act: {
      act: 'lighting',
      stage: 'reaching',
      actFor: 0,
      yaw,
      elevation,
      aim: gazeAt(pose, to),
      to,
    },
    cues: NO_CUES,
  };
}

/** How far out to the mannequin the hand of a body `lighting` one is, 0 to 1. */
export function outOf({ stage, actFor: t }: Lighting['act']): number {
  if (stage === 'touching') return 1;
  const share = rise(t, 0, CARRY_TIME);
  return stage === 'reaching' ? share : 1 - share;
}

/**
 * A body lighting a mannequin, `dt` seconds on, its feet rooted and its gaze
 * on the mannequin: the flame is put to it and held there until `input` has
 * the world's answer, whatever that is, and taken back.
 */
export function lighting(
  player: Lighting,
  { told }: Input,
  dt: number,
): Player {
  const { pose, act } = player;
  const { stage, actFor, aim, yaw, elevation } = act;
  const t = actFor + dt;
  if (stage === 'withdrawing' && t >= CARRY_TIME) {
    return { ...player, act: null, cues: NO_CUES };
  }
  const next =
    stage === 'reaching' && t >= CARRY_TIME
      ? 'touching'
      : stage === 'touching' && t >= HELD_TO && told !== null
        ? 'withdrawing'
        : stage;
  const gaze =
    stage === 'reaching'
      ? mixed({ yaw, elevation }, aim, rise(t, 0, CARRY_TIME))
      : aim;
  return {
    ...player,
    pose: { ...pose, ...gaze },
    act: { ...act, stage: next, actFor: next === stage ? t : 0 },
    cues: NO_CUES,
  };
}
