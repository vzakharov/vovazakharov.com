/**
 * What a reload brings back of a visit: one record per meadow, its meadow
 * settled at rest (`keeping.ts`), every moment in it on the next load's
 * clock.
 */

import { z } from 'zod';

import type { Seeded } from '@/kernel/shared/typings';

import {
  GAITS,
  SHELTER_SEATS,
  TOWARDS,
  type WalkStart,
} from '@/mushrooms/shared/world';
import {
  INSECT_KINDS,
  PERCH_KINDS,
  SIDES,
} from '@/mushrooms/entities/insect/index.node-safe';
import {
  MUSHROOM_SPECIES,
  SPROUT_MS,
  WINDOW_KINDS,
} from '@/mushrooms/entities/mushroom/index.node-safe';

import { type KeptMeadow, PICKERS_SHUT, type Unkept } from '../../game';

/** The record's format: a record of any other is not read, and is never overwritten. */
export const KEPT_VERSION = 1;

/**
 * The moment every kept stamp is set to: longer before the load's start
 * than any span a rule measures from a stamp, so each reads it as long over.
 */
export const RESTED_AT = -SPROUT_MS;

/** What a meadow opens with in place of the selection, the pickers and the shower, which belong to the load that had them. */
export const UNKEPT = {
  ...PICKERS_SHUT,
  selected: undefined,
  rain: undefined,
} as const satisfies Unkept;

/** One kept meadow, the visit seed that grew its world, and where the child stood in it and how, as the walk reopens there. */
export type Kept = Seeded &
  WalkStart & {
    version: typeof KEPT_VERSION;
    meadow: KeptMeadow;
  };

const idSchema = z.string();
const seedSchema = z.number();
const point = { x: z.number(), y: z.number() };
/** A key the model always carries, its value possibly `undefined`: `.optional()` would type the key itself as optional. */
const orNone = <Schema extends z.ZodType>(schema: Schema) =>
  z.union([schema, z.undefined()]);

const mushroom = {
  id: idSchema,
  seed: seedSchema,
  species: z.enum(MUSHROOM_SPECIES),
};
const footed = { foot: z.object(point), lean: z.literal([-1, 1]) };
const sprout = { parent: idSchema, at: z.number() };

const perchKindSchema = z.enum(PERCH_KINDS);
const perchSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: perchKindSchema.extract(['flower', 'cap', 'air']),
    id: idSchema,
  }),
  z.object({
    kind: perchKindSchema.extract(['shelter']),
    id: idSchema,
    seat: z.literal(SHELTER_SEATS),
  }),
  z.object({ kind: perchKindSchema.extract(['away']), side: z.enum(SIDES) }),
]);

const legSchema = z.object({
  departs: z.number(),
  arrives: z.number(),
  dash: z.object({ time: z.number(), way: z.number() }).optional(),
  hops: z.object({ every: z.number(), range: z.number() }).optional(),
  pivots: z.number().optional(),
  from: perchSchema,
  to: perchSchema,
  leaves: z.number(),
  out: z.number().optional(),
});

const insectKindSchema = z.enum(INSECT_KINDS);
const flier = {
  id: idSchema,
  seed: seedSchema,
  leg: legSchema,
  legs: z.number(),
  shied: z.number().optional(),
};
const flierSchema = z.union([
  z.object({ ...flier, kind: insectKindSchema.exclude(['bee']) }),
  z.object({
    ...flier,
    kind: insectKindSchema.extract(['bee']),
    pollen: z.object({
      from: orNone(idSchema),
      specks: z.number(),
      pollinates: z.boolean(),
    }),
  }),
]);

const sownSchema = z.union([
  z.object({
    id: idSchema,
    seed: seedSchema,
    ring: z.number(),
    parent: idSchema,
  }),
  z.object({
    id: idSchema,
    seed: seedSchema,
    foot: z.object({ ...point, size: z.number() }),
  }),
]);

const keptMeadowSchema = z.object({
  mushrooms: z.array(
    z.object({
      ...mushroom,
      ...footed,
      house: z.object({
        windows: z.array(z.enum(WINDOW_KINDS)),
        door: z.boolean(),
      }),
      sprout: z.object(sprout).optional(),
    }),
  ),
  spores: z.array(z.object({ ...mushroom, ...footed, ...sprout })),
  scattered: z.number(),
  insects: z.array(flierSchema),
  planted: z.array(sownSchema),
  pulled: z.array(idSchema),
  grown: z.number(),
  released: z.number(),
  dusk: z.object({
    startedAt: z.number(),
    from: z.number(),
    toward: z.enum(TOWARDS),
  }),
  nightRuns: z.object({
    due: orNone(z.number()),
    made: z.number(),
    last: orNone(
      z.object({ at: z.number(), from: idSchema, to: orNone(idSchema) }),
    ),
  }),
});

/**
 * The record, checked against the model's own types: a field the model
 * changes and this does not fails the type check. Its shape is pinned by
 * `kept-record.schema.json`, so a change to it meets the question of
 * `KEPT_VERSION`.
 */
export const keptSchema = z.object({
  version: z.literal(KEPT_VERSION),
  seed: seedSchema,
  eye: z.object({ ...point, heading: z.number() }),
  gait: z.enum(GAITS),
  meadow: keptMeadowSchema,
}) satisfies z.ZodType<Kept>;

/** `raw` as a kept meadow, or `undefined` when it is of another version or is not one at all. */
export function readKept(raw: unknown): Kept | undefined {
  const read = keptSchema.safeParse(raw);
  return read.success ? read.data : undefined;
}
