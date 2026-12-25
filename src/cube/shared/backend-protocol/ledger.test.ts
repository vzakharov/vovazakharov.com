import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ENTRY,
  type Entry,
  type Ledger,
  overlaid,
  type ScoredAt,
  thingOf,
} from './ledger';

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

/** A machine, and a game it holds. */
const PLAYED: ScoredAt = {
  machine: '10/1/2/0',
  text: 'hunt #1',
  version: { major: 0, minor: 0 },
};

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

/** The things that the scores of `PLAYED` are, each of `others` saying what of it is otherwise. */
const thingsOf = (
  others: ReadonlyArray<Partial<ScoredAt>>,
): ReadonlySet<string> =>
  new Set(
    others.map((other) =>
      thingOf({ about: 'scores', ...PLAYED, ...other, best: [] }),
    ),
  );

describe('thingOf', () => {
  it('tells the things of one room apart', () => {
    assert.equal(new Set(REPO.map((entry) => thingOf(entry))).size, 3);
  });

  it('tells a machine’s scores in one game from those in another', () => {
    const later = { version: { major: 1, minor: 0 } };
    const games = [{}, { text: 'hunt #2' }, { machine: '10/1/2/1' }, later];
    assert.equal(thingsOf(games).size, games.length);
    // Under one major part of the language's version a sentence says one game.
    const wider = { version: { major: 0, minor: 7 } };
    assert.equal(thingsOf([{}, wider]).size, 1);
  });
});

/** Whether a score may be signed `who`. */
const signed = (who: string): boolean =>
  ENTRY.safeParse({
    seq: 1,
    about: 'scores',
    ...PLAYED,
    best: [{ who, score: 10, seed: 1 }],
  }).success;

describe('a score’s signature', () => {
  it('is three of a machine’s letters and nothing else', () => {
    for (const who of ['VOV', 'A.!']) assert.ok(signed(who), who);
    for (const who of ['', 'AB', 'ABCD', 'abc', 'A B', '<b>']) {
      assert.ok(!signed(who), who);
    }
  });
});
