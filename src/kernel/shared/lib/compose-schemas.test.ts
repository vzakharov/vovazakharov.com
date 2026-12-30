import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { z } from 'zod';

import { composeSchemas } from './compose-schemas.ts';

const pointSchema = z.object({ x: z.number(), y: z.number() });
const runEndsSchema = z.object({ from: z.string(), to: z.string() });
const RUN = { x: 1, y: 2, from: 'a', to: 'b' };

describe('composeSchemas', () => {
  it('parses every member of every schema', () => {
    const runSchema = composeSchemas(pointSchema, runEndsSchema);
    const run: { x: number; y: number; from: string; to: string } =
      runSchema.parse(RUN);
    assert.deepEqual(run, RUN);
    assert.equal(runSchema.safeParse({ x: 1, y: 2, from: 'a' }).success, false);
  });

  it('lets a later key override an earlier one', () => {
    const labelledSchema = composeSchemas(
      pointSchema,
      z.object({ x: z.string() }),
    );
    const labelled: { x: string; y: number } = labelledSchema.parse({
      x: 'left',
      y: 2,
    });
    assert.deepEqual(labelled, { x: 'left', y: 2 });
    assert.equal(labelledSchema.safeParse({ x: 1, y: 2 }).success, false);
  });

  it('keeps the first schema’s config', () => {
    assert.equal(
      composeSchemas(pointSchema.strict(), runEndsSchema).safeParse({
        ...RUN,
        extra: true,
      }).success,
      false,
    );
  });

  it('takes own members by .extend', () => {
    const runSchema = composeSchemas(pointSchema, runEndsSchema).extend({
      shown: z.boolean(),
    });
    assert.equal(runSchema.safeParse({ ...RUN, shown: true }).success, true);
  });
});
