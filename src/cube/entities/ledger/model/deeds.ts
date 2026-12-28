import { pick } from '@/kernel/shared/lib/collections';

import {
  type AtMachine,
  doerOf,
  type Entry,
  roomOfMachine,
  type ScoredAt,
} from '@/cube/shared/backend-protocol';

/** A machine, and what the game a score was set in there says: it may hold another by now. */
export type GameAt = AtMachine & { text: ScoredAt['text'] };

/**
 * What a player leaves in a room: a drawing on its wall, or a score in the game
 * of one of its machines. A room bought is a holding instead.
 */
export type Deed = { about: 'drawing' } | (GameAt & { about: 'scores' });

/** What a player has left in each room they left anything in, by `roomKey`. */
export type Deeds = ReadonlyMap<string, readonly Deed[]>;

/** What the player has left where, the same object until that changes. */
export type WithDeeds = { deeds: () => Deeds };

/** The key of the room where `entry` has something of `player`'s, and what; null where it has nothing in a room. */
function deedOf(entry: Entry, player: string): [string, Deed] | null {
  if (entry.about === 'scores') {
    const room = roomOfMachine(entry.machine);
    const isOnIt = entry.best.some((one) => one.player === player);
    if (!isOnIt || room === null) return null;
    return [room, pick(entry, 'about', 'machine', 'text')];
  }
  if (entry.about !== 'drawing' || doerOf(entry) !== player) return null;
  return [entry.room, pick(entry, 'about')];
}

export function deedsIn(entries: readonly Entry[], player: string): Deeds {
  const deeds = new Map<string, Deed[]>();
  for (const entry of entries) {
    const done = deedOf(entry, player);
    if (done === null) continue;
    const [room, deed] = done;
    deeds.set(room, [...(deeds.get(room) ?? []), deed]);
  }
  return deeds;
}
