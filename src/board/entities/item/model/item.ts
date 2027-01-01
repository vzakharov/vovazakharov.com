/**
 * The board's items: one schema for the files in the repo, the rows in the
 * artifact's `db` and the data baked into the page, and the one merge that
 * reconciles them — the newer `updated` wins per item, a tie going to the
 * overlay, so a row the operator just wrote beats the baked copy it came from.
 * A deletion is a tombstone (`deleted: true`), kept through every merge, so an
 * older copy elsewhere never brings the item back.
 */
// A namespace import, unlike `import { z }`, lets esbuild leave zod's locales
// out of the board page, about 340 KB of them.
import * as z from 'zod';

/** The `db` path grammar's segment alphabet, so an item id is its row's doc id. */
const idSchema = z.string().regex(/^[\w-]{1,64}$/);

export const STICKY_COLORS = [
  'yellow',
  'pink',
  'blue',
  'green',
  'orange',
  'purple',
  'gray',
] as const;
const colorSchema = z.enum(STICKY_COLORS);

export const TEXT_SIZES = ['h1', 'h2', 'body'] as const;

const commonSchema = z.object({
  id: idSchema,
  /** ISO 8601, compared as a string — every writer emits `toISOString()`. */
  updated: z.iso.datetime(),
  /** A `user` capability id (`u_…`) for a person, `agent:<role>` for a session. */
  author: z.string().min(1),
  deleted: z.boolean().optional(),
  /** Among what was added last: set by hand, by whoever adds it. */
  fresh: z.boolean().optional(),
});

const placedSchema = commonSchema.extend({ x: z.number(), y: z.number() });

/**
 * A card's mark: one emoji (short, and no ASCII letter, so a word is not one),
 * or `icons/<name>.svg` beside the page. An SVG loads as an `<img>`, so it
 * cannot inherit the theme: its strokes carry the sticky ink's colour.
 */
const iconSchema = z.union([
  z
    .string()
    .min(1)
    .max(8)
    .regex(/^[^A-Za-z]+$/),
  z.string().regex(/^icons\/[\w-]+\.svg$/),
]);

const markedSchema = z.object({ icon: iconSchema.optional() });

const stickySchema = placedSchema
  .extend({
    kind: z.literal('sticky'),
    text: z.string(),
    color: colorSchema,
    w: z.number().positive(),
    /** Ticked off, on a card that is a task. */
    done: z.boolean().optional(),
  })
  .extend(markedSchema.shape);

const zoneSchema = placedSchema
  .extend({
    kind: z.literal('zone'),
    title: z.string(),
    w: z.number().positive(),
    h: z.number().positive(),
    color: colorSchema.optional(),
  })
  .extend(markedSchema.shape);

const imageSchema = placedSchema.extend({
  kind: z.literal('image'),
  /** `images/<file>` beside the page, or `/_blob/<asset id>` for an upload. */
  src: z.string().regex(/^(images\/[\w.-]+|\/_blob\/[\da-f]{32})$/),
  w: z.number().positive(),
  caption: z.string().optional(),
});

const textSchema = placedSchema.extend({
  kind: z.literal('text'),
  text: z.string(),
  size: z.enum(TEXT_SIZES),
  w: z.number().positive().optional(),
});

/** The way a spiralling line turns, its bend growing from its start. */
export const SPIRALS = ['cw'] as const;

const spiralledSchema = z.object({ spiral: z.enum(SPIRALS).optional() });
export type Spiralled = z.infer<typeof spiralledSchema>;

/** A line's stroke as a multiple of the plain one's. */
const weightedSchema = z.object({ weight: z.number().positive().optional() });
export type Weighted = z.infer<typeof weightedSchema>;

const lineSchema = commonSchema
  .extend({
    kind: z.literal('line'),
    from: idSchema,
    to: idSchema,
    label: z.string().optional(),
    dashed: z.boolean().optional(),
  })
  .extend(spiralledSchema.shape)
  .extend(weightedSchema.shape);

export const itemSchema = z.discriminatedUnion('kind', [
  stickySchema,
  zoneSchema,
  imageSchema,
  textSchema,
  lineSchema,
]);
export type Item = z.infer<typeof itemSchema>;
export type PlacedItem = Exclude<Item, { kind: 'line' }>;
export type LineItem = Extract<Item, { kind: 'line' }>;

/** `base` overlaid with `overlay`, item by item; order follows `base`, new ids after. */
export function mergeItems(
  base: readonly Item[],
  overlay: readonly Item[],
): Item[] {
  const merged = new Map(base.map((item) => [item.id, item]));
  for (const item of overlay) {
    const current = merged.get(item.id);
    if (!current || item.updated >= current.updated) merged.set(item.id, item);
  }
  return [...merged.values()];
}

/** The items `overlay` changes in `base`: what a sync writes back to the repo. */
export function newerThan(
  base: readonly Item[],
  overlay: readonly Item[],
): Item[] {
  const byId = new Map(base.map((item) => [item.id, item]));
  return overlay.filter((item) => {
    const current = byId.get(item.id);
    return !current || item.updated > current.updated;
  });
}

/**
 * The item a `db` row holds, its body checked against the schema and its id
 * against the doc id it is stored under. A row that fails is an error, never
 * skipped: a sync that dropped it would lose the operator's edit silently.
 */
export function parseDbRow(docId: string, body: unknown): Item {
  const item = itemSchema.parse(body);
  if (item.id !== docId)
    throw new Error(`db row ${docId} holds item ${item.id}: ids must match`);
  return item;
}
