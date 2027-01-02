import { pick } from '@/kernel/shared/lib/collections';

import type { AtEpoch } from '@/cube/shared/lib/clock';
<<<<<<< HEAD
import {
  carriedAddress,
  planted,
  roomAt,
  type Standing,
} from '@/cube/entities/world';
=======
import type { PinnedBy } from '@/cube/entities/ledger';
import { type PacedRoom, type Room, roomKey } from '@/cube/entities/world';
>>>>>>> origin/main
import type { Creature } from '@/cube/features/creatures';
import { restroomClockIn } from '@/cube/features/decor';
import { plantedSetting } from '@/cube/features/player';

/** A creature as the page shows it: the `restroom` its drawing hangs in, how the clock there runs, and who drew it. */
export type Waking = Creature & PacedRoom & PinnedBy;

export type WithWaking = { waking: Waking };

export type WakingAt = AtEpoch & WithWaking;

export type WakingsAt = AtEpoch & { wakings: readonly Waking[] };

<<<<<<< HEAD
/** The address of the cube that puts one where `at` says. */
export const cubeAt = async (at: Standing): Promise<string> =>
  `/cube#${await carriedAddress(planted, at)}`;

export async function wakingOf(
=======
/** `creature` with its drawing hanging in the restroom `room`. */
export function wakingOf(
>>>>>>> origin/main
  creature: Creature,
  room: Room,
  { by }: PinnedBy = {},
): Waking {
  const restroom = roomKey(room);
  const clock = restroomClockIn(plantedSetting(room));
  if (clock === null) throw new Error(`${restroom} is no restroom`);
  return { ...creature, restroom, room, by, ...pick(clock, 'pace') };
}
