import { pick } from '@/kernel/shared/lib/collections';

import { minus, times, type Vec3 } from '@/cube/entities/world';

import { bearing, footAt, gazeAt, gazeBetween } from './arm';
import { NO_CUES } from './cue';
import { rise } from './ease';
import { flicked } from './match';
import type { Acting, Player } from './player';
import type { Input } from './step';

type Lighting = Acting<'lighting'>;

/** Seconds the flame takes to the mannequin, and back. */
const CARRY_TIME = 0.6;
/** Seconds the flame is held to the mannequin at the least, answered or not. */
const HELD_TO = 0.5;

/**
 * The share of the way down to the flame that the eyes follow it: it is held
 * out before them, and the face over it stays in sight.
 */
const DIPS = 0.1;

/** How far short of the mannequin the flame is held, in room sides. */
const SHORT = 0.008;

/**
 * The `player` putting its match to the mannequin a hand held out to it meets
 * at `chest`, once the match is lit.
 */
export function putTo(player: Player, chest: Vec3): Lighting {
  const { pose, match } = player;
  const { yaw: way } = bearing(pose, footAt(chest));
  const to = minus(chest, times([Math.cos(way), 0, Math.sin(way)], SHORT));
  const { yaw, elevation } = pose;
  const flame = gazeAt(pose, to);
  return {
    ...player,
    act: {
      act: 'lighting',
      stage: match?.state === 'lit' ? 'reaching' : 'striking',
      actFor: 0,
      yaw,
      elevation,
      aim: {
        ...gazeBetween({ yaw, elevation }, flame, DIPS),
        ...pick(flame, 'yaw'),
      },
      to,
      caught: false,
    },
    cues: NO_CUES,
  };
}

/** How far out to the mannequin the hand of a body `lighting` one is, 0 to 1. */
export function outOf({ stage, actFor: t }: Lighting['act']): number {
  if (stage === 'striking') return 0;
  if (stage === 'touching') return 1;
  const share = rise(t, 0, CARRY_TIME);
  return stage === 'reaching' ? share : 1 - share;
}

/**
 * A body lighting a mannequin, `dt` seconds on, its feet rooted from the press
 * until its hand is back, and its gaze on the mannequin: its match is struck
 * if it was not lit, put to the mannequin and held there until `input` has the
 * world's answer, whatever that is, and taken back, to be thrown away once the
 * mannequin has caught. One that goes out on the way, or never lights, is
 * taken back at once.
 */
export function lighting(
  player: Lighting,
  { told }: Input,
  dt: number,
): Player {
  const { pose, act, match } = player;
  const { stage, actFor, aim, yaw, elevation, caught } = act;
  const t = actFor + dt;
  if (match === null || match.state === 'out') {
    return { ...player, act: null, cues: NO_CUES };
  }
  if (stage === 'withdrawing' && t >= CARRY_TIME) {
    return {
      ...player,
      act: null,
      match: caught ? flicked(match) : match,
      cues: NO_CUES,
    };
  }
  const isLit = match.state === 'lit';
  const next =
    stage === 'striking' && isLit
      ? 'reaching'
      : stage === 'reaching' && t >= CARRY_TIME
        ? 'touching'
        : stage === 'touching' && t >= HELD_TO && told !== null
          ? 'withdrawing'
          : stage;
  const gaze =
    stage === 'striking' || stage === 'reaching'
      ? gazeBetween({ yaw, elevation }, aim, rise(t, 0, CARRY_TIME))
      : aim;
  const moved = { ...pose, ...gaze };
  return {
    ...player,
    pose: moved,
    act:
      next === stage
        ? { ...act, actFor: t }
        : {
            ...act,
            ...pick(moved, 'yaw', 'elevation'),
            stage: next,
            actFor: 0,
            caught: next === 'withdrawing' && told === 'done',
          },
    cues: NO_CUES,
  };
}
