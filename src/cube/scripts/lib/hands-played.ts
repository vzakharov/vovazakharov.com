import { pick } from '@/kernel/shared/lib/collections';

<<<<<<< HEAD
import { UNALTERED } from '@/cube/entities/ledger';
=======
import type { Drawing } from '@/cube/shared/backend-protocol';
>>>>>>> origin/main
import {
  portalNear,
  type Pose,
<<<<<<< HEAD
=======
  type Takeable,
  UNALTERED,
>>>>>>> origin/main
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
  sheetOf,
  standingAt,
  STILL,
} from '@/cube/features/player';

import { eyeOn, mannequinOn } from './hands-stage';
import { rolledMaze } from './planted-rooms';

/** Seconds of a frame of what is played. */
export const PLAYED_FRAME = 1 / 60;

/** The frame of `played` at second `at`, wanted for the picture `what`. */
export function frameAt(
  played: readonly Player[],
  at: number,
  what: string,
): Player {
  const found = played[Math.round(at / PLAYED_FRAME)];
  if (found === undefined) throw new Error(`Never ${what}`);
  return found;
}

/**
 * The `find` taken by a body at `pose`, every frame of it: the hand pressed,
 * the feet given `moving`, and the world saying yes `ANSWERED_AFTER` seconds
 * after it is asked.
 */
export function takenFind(
  pose: Pose,
  find: Takeable,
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
    const around = { ...NONE_AROUND, finds: [find] };
    played.push(play(was, input, PLAYED_FRAME, plantedWalls, null, around));
  } while (played.at(-1)?.found !== null);
  return played;
}

export const stagedHands = (
  player: Player,
  taken: readonly string[] = [],
  halfAcross?: number,
  drawing: Drawing = [],
) => {
  const held = sheetOf(player, halfAcross);
  return [
    player.pose,
    {
      moving: handsOf(player, halfAcross),
      sheet: held && { ...held, drawing },
      emptied: taken,
      handLight: glowOf(player),
    },
  ] as const;
};

/** The matchbox in the hands of the scenes a match is struck in. */
const BOX = '9/1/3';

/** `seconds` of a body from `start` given `inputOf` each frame, by its number, every frame of them. */
function playedOut(
  start: Pose,
  seconds: number,
  inputOf: (frame: number) => Partial<Input>,
  chest: Vec3 | null = null,
): Player[] {
  const around = { ...NONE_AROUND, chest };
  const played = [standingAt(start)];
  for (let frames = 0; frames < seconds / PLAYED_FRAME; frames += 1) {
    const was = played.at(-1) ?? standingAt(start);
    const input = { ...STILL, ...inputOf(frames) };
    played.push(play(was, input, PLAYED_FRAME, plantedWalls, null, around));
  }
  return played;
}

/** The number of the frame a second in, by which a box is well up. */
const A_SECOND_IN = Math.round(1 / PLAYED_FRAME);

/**
 * The box of `room` with `left` matches in it, out and looked at from a second
 * in: every frame of it.
 */
export const lookedInto = (start: Pose, room: string, left: number): Player[] =>
  playedOut(start, 5, (frame) => ({
    match: frame === 0 ? { box: room } : null,
    view: frame === A_SECOND_IN,
    left,
  }));

/** The empty box of `room` looked at with none in the hands, every frame of it. */
export const lookedOnce = (start: Pose, room: string): Player[] =>
  playedOut(start, 4, (frame) => ({
    match: frame === 0 ? { view: room } : null,
    left: 0,
  }));

/**
 * A match out of its box and struck at a second, every frame of `seconds` of
 * it, by the mannequin a hand meets at `chest` or with none about.
 */
export function lightingUp(
  start: Pose,
  chest: Vec3 | null,
  seconds: number,
): Player[] {
  return playedOut(
    start,
    seconds,
    (frame) => ({
      match: frame === 0 ? { box: BOX } : null,
      fire: frame === A_SECOND_IN,
      told: frame * PLAYED_FRAME > 2.8 ? 'done' : null,
    }),
    chest,
  );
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
