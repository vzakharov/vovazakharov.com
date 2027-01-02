import { pick } from '@/kernel/shared/lib/collections';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import { type PacedRoom, type Room, roomKey } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import { restroomClockIn } from '@/cube/features/decor';
import { plantedSetting } from '@/cube/features/player';

/** A creature as the page shows it: the `restroom` its drawing hangs in, and how the clock there runs. */
export type Waking = Creature & PacedRoom;

export type WithWaking = { waking: Waking };

export type WakingAt = AtEpoch & WithWaking;

export type WakingsAt = AtEpoch & { wakings: readonly Waking[] };

/** `creature` with its drawing hanging in the restroom `room`. */
export function wakingOf(creature: Creature, room: Room): Waking {
  const restroom = roomKey(room);
  const clock = restroomClockIn(plantedSetting(room));
  if (clock === null) throw new Error(`${restroom} is no restroom`);
  return { ...creature, restroom, room, ...pick(clock, 'pace') };
}
