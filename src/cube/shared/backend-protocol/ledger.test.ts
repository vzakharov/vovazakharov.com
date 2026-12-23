import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Entry, type Ledger, overlaid, thingOf } from './ledger';

const PLAYER = 'p'.repeat(43);

const REPO: readonly Entry[] = [
  { seq: 1, about: 'find', room: '9/1/2' },
  { seq: 2, about: 'player', player: PLAYER, balance: 90, matchboxes: [] },
  { seq: 3, about: 'mannequin', room: '9/1/2', beat: null },
];
const SERVER: readonly Entry[] = [
  { seq: 4, about: 'mannequin', room: '9/1/2', beat: 41 },
  {
    seq: 5,
    about: 'player',
    player: PLAYER,
    balance: 40,
    matchboxes: [{ room: '9/1/2', matches: 1 }],
  },
];
const NONE: Ledger = new Map();

describe('overlaid', () => {
  it('keeps the repo’s entry until the server has a later one', () => {
    const both = overlaid(overlaid(NONE, REPO), SERVER);
    assert.deepEqual(
      [...both.values()].map(({ seq }) => seq),
      [1, 5, 4],
    );
  });

  it('answers the same in whichever order the two come', () => {
    const forward = overlaid(overlaid(NONE, REPO), SERVER);
    const backward = overlaid(overlaid(NONE, SERVER), REPO);
    assert.deepEqual(backward, forward);
  });

  it('is the ledger it was given where nothing is later', () => {
    const ledger = overlaid(NONE, [...REPO, ...SERVER]);
    assert.equal(overlaid(ledger, REPO), ledger);
    assert.equal(overlaid(ledger, []), ledger);
  });
});

describe('thingOf', () => {
  it('tells the things of one room apart', () => {
    assert.equal(new Set(REPO.map((entry) => thingOf(entry))).size, 3);
  });
});
