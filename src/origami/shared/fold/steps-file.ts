/**
 * A `*.steps.json` file: a design's steps as data, for the steps a sequence
 * folds without a design's code around them.
 */
import { z } from 'zod';

import type { Step } from './fold.ts';
import { FOLD_DIRECTIONS } from './state.ts';

const pointSchema = z.tuple([z.number(), z.number()]);

const selectionSchema = z.union([
  z.enum(['all', 'flap']),
  z.object({ tag: z.string() }).strict(),
  z.object({ at: pointSchema, top: z.number() }).strict(),
  z.object({ at: pointSchema, bottom: z.number() }).strict(),
  z
    .object({ at: pointSchema, layers: z.tuple([z.number(), z.number()]) })
    .strict(),
  z.object({ at: pointSchema, all: z.literal(true) }).strict(),
]);

/** Strict, so a file growing a field this does not know fails here rather
 * than being dropped. */
const stepSchema: z.ZodType<Step> = z
  .object({
    line: z.object({ p: pointSchema, q: pointSchema }).strict(),
    moving: pointSchema,
    select: selectionSchema.optional(),
    direction: z.enum([...FOLD_DIRECTIONS, 'tuck']).optional(),
    into: z.object({ at: pointSchema, below: z.number() }).strict().optional(),
    angle: z.number().optional(),
    tag: z.string().optional(),
    lower: z.string().optional(),
    hold: z.number().optional(),
  })
  .strict();

export const stepsSchema = z.array(stepSchema);
