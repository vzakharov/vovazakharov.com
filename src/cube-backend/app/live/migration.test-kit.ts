import assert from 'node:assert/strict';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';

import { ENTRY, type Entry, thingOf } from '@/cube/shared/backend-protocol';

import { migrated } from '@/cube-backend/shared/sql/index.test-only';

const ROW = z.object({ thing: z.string(), seq: z.number(), entry: z.string() });

type Held = ReadonlyArray<
  Record<string, unknown> &
    Partial<Record<'about' | 'thing' | 'player' | 'room', string>>
>;

/** The world's database that held `entries`, and what `fill` puts beside them, when `before` was the next of its migrations to run, once that and all after it have. */
export const databaseOver = (
  before: string,
  entries: Held,
  fill?: (old: DatabaseSync) => void,
): DatabaseSync =>
  migrated(new URL('migrations/', import.meta.url), {
    before,
    fill: (old) => {
      const insert = old.prepare('INSERT INTO entry VALUES (?, ?, ?)');
      for (const [i, entry] of entries.entries()) {
        const { about = '', player, room = '' } = entry;
        const { thing = `${about}/${player ?? room}` } = entry;
        const seq = i + 1;
        insert.run(thing, seq, JSON.stringify({ ...entry, seq }));
      }
      fill?.(old);
    },
  });

/** The ledger of `database`, in the order it was written. */
export const entriesIn = (database: DatabaseSync): Entry[] =>
  database
    .prepare('SELECT * FROM entry ORDER BY seq')
    .all()
    .map((raw) => {
      const { thing, seq, entry } = ROW.parse(raw);
      const parsed = ENTRY.parse(JSON.parse(entry));
      assert.equal(thing, thingOf(parsed));
      assert.equal(seq, parsed.seq);
      return parsed;
    });

/** `entries`, as the ledger held them when `before` was the next of its migrations to run, once that and all after it have. */
export const migratedOver = (before: string, entries: Held): Entry[] =>
  entriesIn(databaseOver(before, entries));
