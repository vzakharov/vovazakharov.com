/** The board's items: one schema for the files in the repo and what the page draws. */
import { z } from 'zod';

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
  updated: z.iso.datetime(),
  /** `agent:<role>` for a session; an opaque id (`u_…`) for a person. */
  author: z.string().min(1),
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
  /** `images/<file>` beside the page. */
  src: z.string().regex(/^images\/[\w.-]+$/),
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
