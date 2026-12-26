import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  doerOf,
  type Entry,
  entrySchema,
  type Ledger,
  overlaid,
  pocketOwnerOf,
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

const undone = (thing: string) => ({ about: 'undone', thing }) as const;

describe('an entry', () => {
  it('has a receipt wherever a player changed the world', () => {
    const without = entrySchema.options.flatMap(({ shape }) =>
      'receipt' in shape ? [] : [shape.about.value],
    );
    assert.deepEqual(without, ['player', 'undone']);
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

describe('doerOf', () => {
  it('names the owner of a room and of a pocket, and whoever paid for the rest', () => {
    const [find, pocket] = REPO;
    assert.ok(find?.about === 'find' && pocket !== undefined);
    const receipt = { by: PLAYER, paid: 7, at: 1 };
    const mount = { at: { u: 0, v: 0 }, facing: { u: 0, v: 1 }, onPost: false };
    assert.deepEqual(
      [
        pocket,
        { about: 'room', room: '9/1/2', owner: PLAYER, mount } as const,
        { ...find, receipt },
        find,
        undone(thingOf(pocket)),
      ].map((entry) => doerOf(entry)),
      [PLAYER, PLAYER, PLAYER, null, null],
    );
  });
});

describe('thingOf', () => {
  it('tells the things of one room apart', () => {
    assert.equal(new Set(REPO.map((entry) => thingOf(entry))).size, 3);
  });
});
