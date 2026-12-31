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

/** The switches kept: whether the map shows, whether the body runs with no Shift held, and whether any other player's voice is heard. */
const SWITCHES = ['map', 'run', 'voices'] as const;

export type SwitchName = (typeof SWITCHES)[number];

/** When something was last set, in milliseconds since the epoch. */
const datedSchema = z.strictObject({ at: z.number() });

type Dated = z.infer<typeof datedSchema>;

/** A switch, null for one put back to its default. */
const switchSchema = datedSchema.extend({
  name: z.enum(SWITCHES),
  on: z.boolean().nullable(),
});

/** Whether the voice of another `player`, by the name on their badge, is on. */
const voiceSchema = datedSchema.extend({
  player: z.string(),
  on: z.boolean(),
});

/** What a player sets one way or the other. */
const settingsSchema = z.strictObject({
  switches: z.array(switchSchema).default([]),
  voices: z.array(voiceSchema).default([]),
});

export type Settings = z.infer<typeof settingsSchema>;

/**
 * All the cube keeps of one player, by section, in the browser and in their
 * Drive alike. Strict, so that a page left open past a deploy that keeps more
 * fails to read a newer copy rather than writing it back with that part gone;
 * a section an older copy lacks reads as empty.
 */
export const keptCopySchema = settingsSchema.extend({
  seen: z.array(seenSchema).default([]),
});

export type Kept = z.infer<typeof keptCopySchema>;

/** What is kept of somebody new. */
export const NOTHING_KEPT: Kept = { seen: [], switches: [], voices: [] };

/** The fields each section's rows are told apart by, whoever they belong to. */
export const SECTION_KEYS = {
  seen: ['world', 'n', 'x', 'y', 'what'],
  switches: ['name'],
  voices: ['player'],
} as const satisfies {
  [S in keyof Kept]: ReadonlyArray<keyof Kept[S][number]>;
};

/** What `row` is told apart by: its `fields`, those of its section in `SECTION_KEYS`. */
export const keyOfRow = <Field extends string>(
  row: Readonly<Record<Field, string | number>>,
  fields: readonly Field[],
): Array<string | number> => fields.map((field) => row[field]);

/** The rows of `mine` that `theirs` has none of by their `fields`, or that `isLater` than its own. */
function fresh<
  Field extends string,
  Row extends Readonly<Record<Field, string | number>>,
>(
  mine: readonly Row[],
  theirs: readonly Row[],
  fields: readonly Field[],
  isLater: (row: Row, than: Row) => boolean = () => false,
): Row[] {
  const told = (row: Row): string => keyOfRow(row, fields).join('/');
  const held = new Map(theirs.map((row) => [told(row), row]));
  return mine.filter((row) => {
    const other = held.get(told(row));
    return other === undefined || isLater(row, other);
  });
}

const isLater = ({ at }: Dated, than: Dated): boolean => at > than.at;

/**
 * What `theirs` takes from `mine` for the two to be one copy: every record of
 * the map it lacks, since a map only grows, and of two settings of one switch
 * or voice the later.
 */
export const newTo = (theirs: Kept, mine: Kept): Kept => ({
  seen: fresh(mine.seen, theirs.seen, SECTION_KEYS.seen),
  switches: fresh(
    mine.switches,
    theirs.switches,
    SECTION_KEYS.switches,
    isLater,
  ),
  voices: fresh(mine.voices, theirs.voices, SECTION_KEYS.voices, isLater),
});

/** `kept` without what `gained` sets anew. */
export const lessSet = (kept: Kept, gained: Kept): Kept => ({
  ...kept,
  switches: fresh(kept.switches, gained.switches, SECTION_KEYS.switches),
  voices: fresh(kept.voices, gained.voices, SECTION_KEYS.voices),
});

/** `kept` once it has taken `gained`, what `newTo` found new to it. */
export function taking(kept: Kept, gained: Kept): Kept {
  const { seen, switches, voices } = lessSet(kept, gained);
  return {
    seen: [...seen, ...gained.seen],
    switches: [...switches, ...gained.switches],
    voices: [...voices, ...gained.voices],
  };
}

export const isEmpty = (kept: Kept): boolean =>
  Object.values(kept).every((rows) => rows.length === 0);
