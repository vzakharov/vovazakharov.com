import assert from 'node:assert/strict';
import { z } from 'zod';

import {
  type Entry,
  entrySchema,
  thingOf,
} from '@/cube/shared/backend-protocol';

import { migrated } from '@/cube-backend/shared/sql/index.test-only';

const rowSchema = z.object({
  thing: z.string(),
  seq: z.number(),
  entry: z.string(),
});

/** `entries`, as the ledger held them when `before` was the next of its migrations to run, once that and all after it have. */
export function migratedOver(
  before: string,
  entries: ReadonlyArray<
    Record<string, unknown> &
      Partial<Record<'about' | 'thing' | 'player' | 'room', string>>
  >,
): Entry[] {
  const database = migrated(new URL('migrations/', import.meta.url), {
    before,
    fill: (old) => {
      const insert = old.prepare('INSERT INTO entry VALUES (?, ?, ?)');
      for (const [i, entry] of entries.entries()) {
        const { about = '', player, room = '' } = entry;
        const { thing = `${about}/${player ?? room}` } = entry;
        const seq = i + 1;
        insert.run(thing, seq, JSON.stringify({ ...entry, seq }));
      }
    },
  });
  return database
    .prepare('SELECT * FROM entry ORDER BY seq')
    .all()
    .map((raw) => {
      const { thing, seq, entry } = rowSchema.parse(raw);
      const parsed = entrySchema.parse(JSON.parse(entry));
      assert.equal(thing, thingOf(parsed));
      assert.equal(seq, parsed.seq);
      return parsed;
    });
}
