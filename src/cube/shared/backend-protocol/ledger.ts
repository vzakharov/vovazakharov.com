import { z } from 'zod';

import { ROOM_KEY } from './presence';
import { BYTES_32 } from './wire';

/**
 * What a player can carry. A matchbox is the first find's, to strike matches
 * on: one is enough, and it is never spent. A match is every find's.
 */
const ITEMS = ['matchbox', 'match'] as const;

/** How many of each thing a player carries; a thing they are out of is left out. */
const CARRIES = z.partialRecord(z.enum(ITEMS), z.number().int().positive());

export type Carries = z.infer<typeof CARRIES>;

const POINT = z.object({ u: z.number(), v: z.number() });

/** Where a room's sign hung when the room was bought. */
export const MOUNT = z.object({
  at: POINT,
  facing: POINT,
  onPost: z.boolean(),
});

/** Whole, and never below nothing. */
export const CUBLES = z.number().int().nonnegative();

/** Grows with every entry written, so that the later of two can be told. */
const WRITTEN = z.object({ seq: z.number().int().positive() });
const OF_ROOM = WRITTEN.extend({ room: ROOM_KEY });

/**
 * How one lasting thing stands: a room's `matchbox`, once taken; a `room`,
 * once sold, and the public ID it is sold to; a room's `mannequin`, once lit —
 * out, or back for good, posed as in the lingering act of that `beat`; a
 * `player`'s balance and what they carry.
 *
 * Every entry is published in the repository.
 */
export const ENTRY = z.discriminatedUnion('about', [
  OF_ROOM.extend({ about: z.literal('matchbox') }),
  OF_ROOM.extend({
    about: z.literal('room'),
    owner: BYTES_32,
    mount: MOUNT,
  }),
  OF_ROOM.extend({
    about: z.literal('mannequin'),
    beat: z.number().int().nullable(),
  }),
  WRITTEN.extend({
    about: z.literal('player'),
    player: BYTES_32,
    balance: CUBLES,
    carries: CARRIES,
  }),
]);

export type Entry = z.infer<typeof ENTRY>;

type Unnumbered<Each> = Each extends Entry ? Omit<Each, 'seq'> : never;

/** An entry as it is written, before the ledger numbers it. */
export type Writing = Unnumbered<Entry>;

/** Where the Worker answers with every entry, to anybody. */
export const LEDGER_PATH = '/ledger';

/** `GET /ledger`, and the file the nightly run leaves in the repository. */
export const ENTRIES = z.array(ENTRY);

/** Each thing's entry, by `thingOf`. */
export type Ledger = ReadonlyMap<string, Entry>;

/** The one thing `entry` is about: two entries with one answer replace each other. */
export const thingOf = (entry: Writing): string =>
  `${entry.about}/${entry.about === 'player' ? entry.player : entry.room}`;

/**
 * `ledger` with `entries` laid over it: of two about one thing the later
 * stands, in whichever order they come. With nothing later among them it is
 * `ledger` itself.
 */
export function overlaid(ledger: Ledger, entries: Iterable<Entry>): Ledger {
  let over: Map<string, Entry> | null = null;
  for (const entry of entries) {
    const thing = thingOf(entry);
    const stands = (over ?? ledger).get(thing);
    if (stands !== undefined && stands.seq >= entry.seq) continue;
    over ??= new Map(ledger);
    over.set(thing, entry);
  }
  return over ?? ledger;
}
