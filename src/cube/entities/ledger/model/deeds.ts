import {
  doerOf,
  type Entry,
  roomOfMachine,
} from '@/cube/shared/backend-protocol';

/** What a player leaves in a room for good, by what its entry is about; a room bought is a holding instead. */
export const DEEDS = [
  'drawing',
  'scores',
  'mannequin',
] as const satisfies ReadonlyArray<Entry['about']>;

export type Deed = (typeof DEEDS)[number];

/** What a player has left in each room they left anything in, by `roomKey`. */
export type Deeds = ReadonlyMap<string, ReadonlySet<Deed>>;

/** What the player has left where, the same object until that changes. */
export type WithDeeds = { deeds: () => Deeds };

/** The key of the room where `entry` has something of `player`'s, and what; null where it has nothing in a room. */
function deedOf(entry: Entry, player: string): [string, Deed] | null {
  if (entry.about === 'scores') {
    const room = roomOfMachine(entry.machine);
    const isOnIt = entry.best.some((one) => one.player === player);
    return isOnIt && room !== null ? [room, entry.about] : null;
  }
  if (entry.about !== 'drawing' && entry.about !== 'mannequin') return null;
  return doerOf(entry) === player ? [entry.room, entry.about] : null;
}

/** What `player` has left in rooms, by `entries`. */
export function deedsIn(entries: readonly Entry[], player: string): Deeds {
  const deeds = new Map<string, Set<Deed>>();
  for (const entry of entries) {
    const done = deedOf(entry, player);
    if (done === null) continue;
    const [room, deed] = done;
    deeds.set(room, (deeds.get(room) ?? new Set()).add(deed));
  }
  return deeds;
}
