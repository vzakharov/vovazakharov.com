import assert from 'node:assert/strict';
import { it } from 'node:test';
import { z } from 'zod';

import {
  ENTRY,
  type Matchbox,
  thingOf,
  type Writing,
} from '@/cube/shared/backend-protocol';

import { migrated } from '@/cube-backend/shared/sql/index.test-only';

import { idOf } from './world.test-kit';

const ROW = z.object({
  thing: z.string(),
  seq: z.number(),
  entry: z.string(),
  account: z.string().nullable(),
});

const ANNA = idOf(1);
const BORIS = idOf(2);

const find = (room: string): Writing => ({ about: 'find', room });
const pocket = (player: string, matchboxes: Matchbox[]): Writing => ({
  about: 'player',
  player,
  balance: 70,
  matchboxes,
});
const mount = {
  at: { u: 1, v: 0.5 },
  facing: { u: -1, v: 0 },
  onPost: false,
};

/** Each thing of `writings` once the column of accounts is there, and whose doing it is. */
function whoseAre(writings: Writing[]): Record<string, string | null> {
  const before = writings.map((writing, i) =>
    ENTRY.parse({ ...writing, seq: i + 1 }),
  );
  const database = migrated(new URL('migrations/', import.meta.url), {
    before: '0006_whose',
    fill: (old) => {
      const insert = old.prepare('INSERT INTO entry VALUES (?, ?, ?)');
      for (const entry of before)
        insert.run(thingOf(entry), entry.seq, JSON.stringify(entry));
    },
  });
  const rows = database
    .prepare('SELECT * FROM entry ORDER BY seq')
    .all()
    .map((raw) => ROW.parse(raw));
  assert.deepEqual(
    rows.map(({ entry }) => ENTRY.parse(JSON.parse(entry))),
    before,
    'every entry says what it said',
  );
  return Object.fromEntries(rows.map(({ thing, account }) => [thing, account]));
}

it('gives rooms to their owners and pockets to their players', () => {
  assert.deepEqual(
    whoseAre([
      { about: 'room', room: '2/1/1', owner: ANNA, mount },
      pocket(BORIS, []),
      { about: 'mannequin', room: '20/3/3', beat: null },
    ]),
    {
      'room/2/1/1': ANNA,
      [`player/${BORIS}`]: BORIS,
      'mannequin/20/3/3': null,
    },
  );
});

it('gives a find to whoever carries the matchbox it was, and loose matches to nobody', () => {
  const whose = whoseAre([
    find('20/3/3'),
    find('20/4/3'),
    find('20/5/5'),
    pocket(ANNA, [
      { room: '20/3/3', matches: 0 },
      { room: '2/0/1', matches: 1 },
    ]),
    pocket(BORIS, [
      { room: '20/5/5', matches: 2 },
      { room: '2/0/1', matches: 1 },
    ]),
  ]);
  assert.equal(whose['find/20/3/3'], ANNA);
  assert.equal(whose['find/20/5/5'], BORIS);
  assert.equal(whose['find/20/4/3'], null);
});

it('leaves a find nobody’s where two carry a matchbox of its room', () => {
  const box = { room: '9/0/0', matches: 3 };
  const whose = whoseAre([
    find('9/0/0'),
    pocket(ANNA, [box]),
    pocket(BORIS, [box]),
  ]);
  assert.equal(whose['find/9/0/0'], null);
});
