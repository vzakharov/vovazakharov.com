import type { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';

import type { Death, Location, Presence } from '@/cube/shared/backend-protocol';
import type { Counted } from '@/cube/shared/lib/clock';
import type { InRoomOf, Room, WithAltered } from '@/cube/entities/world';
import type { showerIn } from '@/cube/features/happenings';

/** A mannequin set alight: which, where it stood, and the account that lit it. */
export type Lit = InRoomOf & Counted & { feet: Location; by: string };

/**
 * What the mannequins set alight get up to. Every call is made inside one
 * transaction of the object's SQL: thrown out of, it leaves no trace, and what
 * it showed, killed or settled is told to players only once it has held.
 */
export type Beings = {
  /** Inside `light`'s transaction, the mannequin already logged as gone. */
  ignite: (lit: Lit, now: number) => void;
  /**
   * A signed-in player moved, went away or came back. `ashore`, they are out
   * on the island and `at` is the doorway they would come back in by.
   */
  whereabouts: (
    account: string,
    at: Location,
    now: number,
    ashore: boolean,
  ) => void;
  /**
   * Called on the object's alarm, when it wakes, after a mannequin is lit, and
   * whenever a player changes rooms or what they watch: often, so it is cheap
   * where nothing is out. Answers with when to be called next, null for never.
   */
  tick: (now: number) => number | null;
};

/** Whatever reads and writes the object's SQL, where beings may keep tables of their own. */
export type WithDb = { db: DrizzleSqliteDODatabase };

/** What the world hands the beings to act on it by. */
export type Reach = WithDb &
  WithAltered & {
    /** Shows a being, by an id no player has, or takes it away by a null pose. */
    show: (presence: Presence) => void;
    /** Whether any player sees or may hear into the room of this `roomKey`. */
    watched: (room: string) => boolean;
    /** Has `account` die, now or as soon as they are back; no one dies twice at once. */
    kill: (account: string, death: Death) => void;
    /** Stands the mannequin of `room` back in it for good, as in `beat`. */
    settle: (room: Room, beat: number) => void;
    showerIn: typeof showerIn;
  };

const stir = (): void => {
  // Nothing comes of it.
};

/** Beings that never stir: a mannequin lit is gone, and nothing comes of it. */
export const inert = (): Beings => ({
  ignite: stir,
  whereabouts: stir,
  tick: () => null,
});
