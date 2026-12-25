import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Entry } from '@/cube/shared/backend-protocol';

<<<<<<< HEAD
import { entriesMigrated } from './migrated-entries.test-kit';
=======
import { migratedOver } from './migration.test-kit';

const BEFORE = '0003_matchboxes';
>>>>>>> origin/main

const ANNA = 'A'.repeat(43);
const BORIS = 'B'.repeat(43);

<<<<<<< HEAD
/** `entries` as the ledger holds them once the matchboxes' migration has run over them. */
const migratedOver = (
  entries: ReadonlyArray<Record<string, unknown>>,
): Entry[] =>
  entriesMigrated(
    '0003_matchboxes',
    entries.map((entry) => {
      const whose = String(entry['player'] ?? entry['room']);
      return [`${String(entry['about'])}/${whose}`, entry];
    }),
  );

=======
>>>>>>> origin/main
const taken = (room: string) => ({ about: 'matchbox', room });
const player = (who: string, carries: Record<string, number>) => ({
  about: 'player',
  player: who,
  balance: 70,
  carries,
});

/** The matchboxes of each player among `entries`. */
const boxesOf = (entries: readonly Entry[]) =>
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
    const entries = migratedOver(BEFORE, [
      taken('6/1/2'),
      sold,
      player(ANNA, {}),
    ]);
    assert.deepEqual(entries, [
      { about: 'find', room: '6/1/2', seq: 1 },
      { ...sold, seq: 2 },
      { about: 'player', player: ANNA, balance: 70, matchboxes: [], seq: 3 },
    ]);
  });

  it('gives a player the matchbox of the first room taken from', () => {
    const entries = migratedOver(BEFORE, [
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
    const entries = migratedOver(BEFORE, [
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
