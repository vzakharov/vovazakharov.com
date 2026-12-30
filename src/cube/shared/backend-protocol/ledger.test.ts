import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  doerOf,
  type Entry,
  entrySchema,
  isOfScores,
  type Ledger,
  overlaid,
  pocketOwnerOf,
  type ScoredAt,
  thingOf,
  type Writing,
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

const undone = (thing: string) => ({ about: 'undone', thing }) as const;

describe('an entry', () => {
  it('has a receipt wherever one player changed the world', () => {
    const without = entrySchema.options.flatMap(({ shape }) =>
      'receipt' in shape ? [] : [shape.about.value],
    );
    // A table of scores is several players’, each named beside their own.
    assert.deepEqual(without, ['player', 'scores', 'undone']);
  });

  it('drops what it does not know, so that an old one still loads', () => {
    const sale = {
      seq: 4,
      about: 'room',
      room: '9/1/2',
      owner: PLAYER,
    } as const;
    // Where the room's sign hung, as the first sales say.
    const mount = { at: { u: 0, v: 0 }, facing: { u: 0, v: 1 }, onPost: false };
    assert.deepEqual(entrySchema.parse({ ...sale, mount }), sale);
  });
});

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

  it('lays an undone entry over the one it undoes, until that is done again', () => {
    const last: Entry = { ...undone('find/9/1/2'), seq: 6 };
    const gone = overlaid(overlaid(NONE, REPO), [last]);
    assert.equal(gone.size, REPO.length);
    assert.equal(gone.get('find/9/1/2'), last);
    const again: Entry = { seq: 7, about: 'find', room: '9/1/2' };
    assert.equal(overlaid(gone, [again]).get('find/9/1/2'), again);
  });
});

describe('pocketOwnerOf', () => {
  it('names the player of a pocket, undone as well, and of nothing else', () => {
    const [find, pocket, mannequin] = REPO;
    assert.ok(
      find !== undefined && pocket !== undefined && mannequin !== undefined,
    );
    assert.deepEqual(
      [
        pocket,
        undone(thingOf(pocket)),
        find,
        mannequin,
        undone(thingOf(find)),
      ].map((entry) => pocketOwnerOf(entry)),
      [PLAYER, PLAYER, null, null, null],
    );
  });
});

describe('isOfScores', () => {
  it('is so of a table of scores, undone as well, and of nothing else', () => {
    const table: Writing = { about: 'scores', ...PLAYED, best: [] };
    assert.deepEqual(
      [table, undone(thingOf(table)), ...REPO].map((entry) =>
        isOfScores(entry),
      ),
      [true, true, ...REPO.map(() => false)],
    );
  });
});

describe('doerOf', () => {
  it('names the owner of a room and of a pocket, and whoever paid for the rest', () => {
    const [find, pocket] = REPO;
    assert.ok(find?.about === 'find' && pocket !== undefined);
    const receipt = { by: PLAYER, paid: 7, at: 1 };
    assert.deepEqual(
      [
        pocket,
        { about: 'room', room: '9/1/2', owner: PLAYER } as const,
        { ...find, receipt },
        find,
        undone(thingOf(pocket)),
      ].map((entry) => doerOf(entry)),
      [PLAYER, PLAYER, PLAYER, null, null],
    );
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
