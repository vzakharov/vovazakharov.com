import { pick } from '@/kernel/shared/lib/collections';

import {
  type Find,
  portalNear,
  type Pose,
  UNALTERED,
  type Vec3,
} from '@/cube/entities/world';
import { mannequinMet, POINTS_WITHIN } from '@/cube/features/happenings';
import {
  askedOf,
  glowOf,
  handsOf,
  type Input,
  NONE_AROUND,
  plantedWalls,
  play,
  type Player,
  standingAt,
  STILL,
} from '@/cube/features/player';

import { eyeOn, mannequinOn, rolledMaze } from './hands-stage';

/** Seconds of a frame of what is played. */
export const PLAYED_FRAME = 1 / 60;

/**
 * The `find` taken by a body at `pose`, every frame of it: the hand pressed,
 * the feet given `moving`, and the world saying yes `ANSWERED_AFTER` seconds
 * after it is asked.
 */
export function takenFind(
  pose: Pose,
  find: Find,
  moving: Partial<Input> = {},
): Player[] {
  const ANSWERED_AFTER = 0.3;
  const played = [standingAt(pose)];
  let waited = 0;
  do {
    const was = played.at(-1);
    if (was === undefined || played.length > 2000) {
      throw new Error('The find was never pocketed');
    }
    if (askedOf(was) !== null) waited += PLAYED_FRAME;
    const input: Input = {
      ...STILL,
      ...moving,
      use: played.length === 1,
      told: waited > ANSWERED_AFTER ? 'done' : null,
    };
    const around = { ...NONE_AROUND, find };
    played.push(play(was, input, PLAYED_FRAME, plantedWalls, null, around));
  } while (played.at(-1)?.found !== null);
  return played;
}

export const stagedHands = (player: Player, taken: readonly string[] = []) =>
  [
    player.pose,
    {
      moving: handsOf(player),
      emptied: taken,
      handLight: glowOf(player),
    },
  ] as const;

/** The matchbox in the hands of the scenes a match is struck in. */
const BOX = '9/1/3';

/**
 * A match out of its box and struck at a second, every frame of `seconds` of
 * it, by the mannequin a hand meets at `chest` or with none about.
 */
export function lightingUp(
  start: Pose,
  chest: Vec3 | null,
  seconds: number,
): Player[] {
  const around = { ...NONE_AROUND, chest };
  const played = [standingAt(start)];
  for (let frames = 0; frames < seconds / PLAYED_FRAME; frames += 1) {
    const was = played.at(-1) ?? standingAt(start);
    const input: Input = {
      ...STILL,
      match: frames === 0 ? { box: BOX } : null,
      fire: frames === Math.round(1 / PLAYED_FRAME),
      told: frames * PLAYED_FRAME > 2.8 ? 'done' : null,
    };
    played.push(play(was, input, PLAYED_FRAME, plantedWalls, null, around));
  }
  return played;
}

/** Every frame of `seconds` of a match put to a mannequin of floor `n`, and the instant they stand there. */
export function setAlight(n: number, seconds: number) {
  const { setting, feet, at } = mannequinOn(n);
  const start = { ...eyeOn(setting.room, feet, 0.19, 0.3), elevation: 0 };
  const chest = mannequinMet(
    {
      setting,
      epochNow: at,
      portalNear: (room) => portalNear(rolledMaze, room, POINTS_WITHIN),
      ...pick(UNALTERED, 'mannequins'),
    },
    start,
  );
  return { played: lightingUp(start, chest, seconds), at };
}
