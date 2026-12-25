import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Entry, overlaid } from '@/cube/shared/backend-protocol';

import { alteredBy, purseOf, UNALTERED } from './altered';

const ME = 'm'.repeat(43);
const OTHER = 'o'.repeat(43);
const MOUNT = {
  at: { u: 1, v: 0.5 },
  facing: { u: -1, v: 0 },
  onPost: false,
};

const ENTRIES: readonly Entry[] = [
  { seq: 1, about: 'find', room: '9/1/2' },
  { seq: 2, about: 'room', room: '9/1/2', owner: ME, mount: MOUNT },
  { seq: 3, about: 'room', room: '9/1/3', owner: OTHER, mount: MOUNT },
  { seq: 4, about: 'mannequin', room: '20/7/7', beat: 41 },
  { seq: 5, about: 'mannequin', room: '20/8/7', beat: null },
  {
    seq: 6,
    about: 'player',
    player: ME,
    balance: 40,
    matchboxes: [{ room: '9/1/2', matches: 3 }],
  },
];
const LEDGER = overlaid(new Map(), ENTRIES);

describe('alteredBy', () => {
  it('sorts the ledger into what each part of the world reads', () => {
    assert.deepEqual(alteredBy(LEDGER), {
      taken: new Set(['9/1/2']),
      sold: new Map([
        ['9/1/2', { mount: MOUNT, owner: ME }],
        ['9/1/3', { mount: MOUNT, owner: OTHER }],
      ]),
      mannequins: new Map([
        ['20/7/7', 41],
        ['20/8/7', null],
      ]),
    });
  });

  it('has what was undone as rolled, beside what was not', () => {
    const undone = ['find/9/1/2', 'room/9/1/2', `player/${ME}`].map(
      (thing, i): Entry => ({ seq: 7 + i, about: 'undone', thing }),
    );
    const after = overlaid(LEDGER, undone);
    const { mannequins } = alteredBy(LEDGER);
    assert.deepEqual(alteredBy(after), {
      taken: new Set(),
      sold: new Map([['9/1/3', { mount: MOUNT, owner: OTHER }]]),
      mannequins,
    });
    assert.deepEqual(purseOf(after, ME), purseOf(new Map(), ME));
  });

  it('leaves the world as rolled where the ledger is empty', () => {
    assert.deepEqual(alteredBy(new Map()), UNALTERED);
  });
});

describe('purseOf', () => {
  it('is that player’s cubles, things and rooms', () => {
    assert.deepEqual(purseOf(LEDGER, ME), {
      balance: 40,
      matchboxes: [{ room: '9/1/2', matches: 3 }],
      holdings: new Map([['9/1/2', MOUNT]]),
    });
  });

  it('is empty for a player with no entry yet', () => {
    assert.deepEqual(purseOf(new Map(), OTHER), {
      balance: 0,
      matchboxes: [],
      holdings: new Map(),
    });
  });
});
