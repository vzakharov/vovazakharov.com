import { z } from 'zod';

const wholeSchema = z.string().regex(/^-?\d+$/u);

/**
 * What a record of the map is of: a room seen, or stood in; the east or south
 * side of it looked at; or a door there the player opened, or looked through
 * while holding it open. A door found to be a portal, as older maps have it, is
 * one opened.
 */
const WHATS = [
  'room',
  'east',
  'south',
  'east-opened',
  'south-opened',
  'east-portal',
  'south-portal',
  'east-crossed',
  'south-crossed',
  'walked',
] as const;

/** One thing a player has seen, `world` being the planted seed it was seen under. */
export const seenSchema = z.strictObject({
  world: z.string(),
  n: z.number().int(),
  x: wholeSchema,
  y: wholeSchema,
  what: z.enum(WHATS),
});

export type Seen = z.infer<typeof seenSchema>;

/** The switches kept: whether the map shows, and whether the body runs with no Shift held. */
export const SWITCHES = ['map', 'run'] as const;

export type SwitchName = (typeof SWITCHES)[number];

<<<<<<< HEAD
/** A switch, and when it was last set, in milliseconds since the epoch. */
const switchSchema = z.strictObject({
=======
/** A switch, null for one put back to its default, and when it was last set, in milliseconds since the epoch. */
const SWITCH = z.strictObject({
>>>>>>> origin/main
  name: z.enum(SWITCHES),
  on: z.boolean().nullable(),
  at: z.number(),
});

/**
 * All the cube keeps of one player, by section, in the browser and in their
 * Drive alike. Strict, so that a page left open past a deploy that keeps more
 * fails to read a newer copy rather than writing it back with that part gone;
 * a section an older copy lacks reads as empty.
 */
export const keptCopySchema = z.strictObject({
  seen: z.array(seenSchema).default([]),
  switches: z.array(switchSchema).default([]),
});

export type Kept = z.infer<typeof keptCopySchema>;

/** The fields each section's rows are told apart by, whoever they belong to. */
export const SECTION_KEYS = {
  seen: ['world', 'n', 'x', 'y', 'what'],
  switches: ['name'],
} as const satisfies {
  [S in keyof Kept]: ReadonlyArray<keyof Kept[S][number]>;
};

/** The rows of `mine` that `theirs` has none of, or that `isLater` than its own. */
function fresh<Row>(
  mine: readonly Row[],
  theirs: readonly Row[],
  keyOf: (row: Row) => string,
  isLater: (row: Row, than: Row) => boolean = () => false,
): Row[] {
  const held = new Map(theirs.map((row) => [keyOf(row), row]));
  return mine.filter((row) => {
    const other = held.get(keyOf(row));
    return other === undefined || isLater(row, other);
  });
}

/**
 * What `theirs` takes from `mine` for the two to be one copy: every record of
 * the map it lacks, since a map only grows, and of two settings of one switch
 * the later.
 */
export const newTo = (theirs: Kept, mine: Kept): Kept => ({
  seen: fresh(mine.seen, theirs.seen, (row) =>
    SECTION_KEYS.seen.map((field) => row[field]).join('/'),
  ),
  switches: fresh(
    mine.switches,
    theirs.switches,
    ({ name }) => name,
    ({ at }, than) => at > than.at,
  ),
});

/** `kept` once it has taken `gained`, what `newTo` found new to it. */
export const taking = (kept: Kept, gained: Kept): Kept => ({
  seen: [...kept.seen, ...gained.seen],
  switches: [
    ...fresh(kept.switches, gained.switches, ({ name }) => name),
    ...gained.switches,
  ],
});

export const isEmpty = (kept: Kept): boolean =>
  Object.values(kept).every((rows) => rows.length === 0);
