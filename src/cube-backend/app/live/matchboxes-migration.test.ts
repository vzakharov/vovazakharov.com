import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { z } from 'zod';

import { ENTRY, thingOf } from '@/cube/shared/backend-protocol';

const MIGRATIONS = new URL('migrations/', import.meta.url);
const TAG = '0003_matchboxes';

const ROW = z.object({ thing: z.string(), seq: z.number(), entry: z.string() });

const ANNA = 'A'.repeat(43);
const BORIS = 'B'.repeat(43);

/** `entries` as the ledger holds them once the matchboxes' migration has run over them. */
function migrated(entries: Array<Record<string, unknown>>) {
  const database = new DatabaseSync(':memory:');
  const files = fs
    .readdirSync(MIGRATIONS)
    .filter((file) => file.endsWith('.sql'))
    .toSorted();
  const run = (file: string): void => {
    database.exec(fs.readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  };
  for (const file of files.filter((each) => each < TAG)) run(file);
  const insert = database.prepare('INSERT INTO entry VALUES (?, ?, ?)');
  for (const [i, entry] of entries.entries()) {
    const about = String(entry['about']);
    const whose = String(entry['player'] ?? entry['room']);
    const seq = i + 1;
    insert.run(`${about}/${whose}`, seq, JSON.stringify({ ...entry, seq }));
  }
  for (const file of files.filter((each) => each >= TAG)) run(file);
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

const taken = (room: string) => ({ about: 'matchbox', room });
const player = (who: string, carries: Record<string, number>) => ({
  about: 'player',
  player: who,
  balance: 70,
  carries,
});

/** The matchboxes of each player among `entries`. */
const boxesOf = (entries: ReturnType<typeof migrated>) =>
  entries.flatMap((entry) =>
    entry.about === 'player' ? [entry.matchboxes] : [],
  );

describe('the migration of matchboxes', () => {
  it('makes finds of the rooms taken from, and leaves the rest be', () => {
    const sold = {
      about: 'mannequin',
      room: '6/1/2',
      beat: null,
    };
    const entries = migrated([taken('6/1/2'), sold, player(ANNA, {})]);
    assert.deepEqual(entries, [
      { about: 'find', room: '6/1/2', seq: 1 },
      { ...sold, seq: 2 },
      { about: 'player', player: ANNA, balance: 70, matchboxes: [], seq: 3 },
    ]);
  });

  it('gives a player the matchbox of the first room taken from', () => {
    const entries = migrated([
      taken('6/1/2'),
      taken('6/4/4'),
      player(ANNA, { matchbox: 1, match: 3 }),
      player(BORIS, { matchbox: 1 }),
    ]);
    assert.deepEqual(boxesOf(entries), [
      [{ room: '6/1/2', matches: 3 }],
      [{ room: '6/1/2', matches: 0 }],
    ]);
  });

  it('fills no matchbox past what it holds, and loses no match', () => {
    const rooms = Array.from({ length: 95 }, (_, i) =>
      taken(`9/${String(i)}/0`),
    );
    const entries = migrated([
      ...rooms,
      player(ANNA, { matchbox: 1, match: 95 }),
      player(BORIS, { matchbox: 1, match: 80 }),
    ]);
    assert.deepEqual(boxesOf(entries), [
      [
        { room: '9/0/0', matches: 40 },
        { room: '9/1/0', matches: 40 },
        { room: '9/2/0', matches: 15 },
      ],
      [
        { room: '9/0/0', matches: 40 },
        { room: '9/1/0', matches: 40 },
      ],
    ]);
  });
});
