import assert from 'node:assert/strict';
import { z } from 'zod';

import { ENTRY, type Entry, thingOf } from '@/cube/shared/backend-protocol';

import { migrated } from '@/cube-backend/shared/sql/index.test-only';

const ROW = z.object({ thing: z.string(), seq: z.number(), entry: z.string() });

/** Entries as an older ledger held them, each by the thing it was about, the earliest first. */
type OldEntries = ReadonlyArray<
  readonly [thing: string, entry: Readonly<Record<string, unknown>>]
>;

/** `entries` as the ledger holds them once the migration `tag`, and those after it, have run over them. */
export function entriesMigrated(tag: string, entries: OldEntries): Entry[] {
  const database = migrated(new URL('migrations/', import.meta.url), {
    before: tag,
    fill: (old) => {
      const insert = old.prepare('INSERT INTO entry VALUES (?, ?, ?)');
      for (const [i, [thing, entry]] of entries.entries()) {
        const seq = i + 1;
        insert.run(thing, seq, JSON.stringify({ ...entry, seq }));
      }
    },
  });
  return database
    .prepare('SELECT * FROM entry ORDER BY seq')
    .all()
    .map((raw) => {
      const { thing, seq, entry } = ROW.parse(raw);
      const parsed = ENTRY.parse(JSON.parse(entry));
      assert.equal(thing, thingOf(parsed));
      assert.equal(seq, parsed.seq);
      return parsed;
    });
}
