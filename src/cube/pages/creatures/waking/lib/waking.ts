import { pick } from '@/kernel/shared/lib/collections';

import { shownId } from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { PinnedBy } from '@/cube/entities/ledger';
import { type PacedRoom, type Room, roomKey } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import { restroomClockIn } from '@/cube/features/decor';
import { plantedSetting } from '@/cube/features/player';

/** A creature as the page shows it: the `restroom` its drawing hangs in, how the clock there runs, and who drew it. */
export type Waking = Creature & PacedRoom;

export type WithWaking = { waking: Waking };

export type WakingAt = AtEpoch & WithWaking;

export type WakingsAt = AtEpoch & { wakings: readonly Waking[] };

/** `creature` with its drawing hanging in the restroom `room`, whose receipt says who drew it better than the code. */
export function wakingOf(
  creature: Creature,
  room: Room,
  { by }: PinnedBy = {},
): Waking {
  const restroom = roomKey(room);
  const clock = restroomClockIn(plantedSetting(room));
  if (clock === null) throw new Error(`${restroom} is no restroom`);
  const drawnBy = by === undefined ? creature.drawnBy : shownId(by);
  return { ...creature, restroom, room, drawnBy, ...pick(clock, 'pace') };
}
