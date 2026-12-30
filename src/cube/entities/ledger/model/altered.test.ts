import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import {
  type CarriedPen,
  type Cubon,
  type Entry,
  overlaid,
} from '@/cube/shared/backend-protocol';

import {
  alteredBy,
  cubonsWith,
  type Pinned,
  purseOf,
  UNALTERED,
} from './altered';

const ME = 'm'.repeat(43);
const OTHER = 'o'.repeat(43);
const MOUNT = {
  at: { u: 1, v: 0.5 },
  facing: { u: -1, v: 0 },
  onPost: false,
};
const SHEET = { room: '20/9/9', beat: 77 };
const PEN: CarriedPen = { room: '20/5/5', kind: 'ballpoint', ink: 0x80_10_20 };
const CUBON: Cubon = { id: 'run-0', passed: 2 };

/** A table of scores with one of each of `players` on it. */
const scoresOn = (machine: string, ...players: string[]): Entry => ({
  seq: 13,
  about: 'scores',
  machine,
  text: 'jump by touch',
  version: { major: 1, minor: 1 },
  best: players.map((player) => ({ player, score: 9, seed: 1 })),
});

/** A drawing nobody has done anything to since it was pinned. */
const untouched = (pinnedAt: number): Pinned => ({
  pinnedAt,
  fate: undefined,
  redrawn: undefined,
  creature: undefined,
});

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
    pens: [PEN],
    hauntedSheets: [SHEET],
    cubons: [CUBON],
  },
  {
    seq: 7,
    about: 'haunted-sheet',
    ...SHEET,
    receipt: { by: ME, paid: 14, at: 5 },
  },
  {
    seq: 8,
    about: 'drawing',
    room: '3/0/1',
    receipt: { by: ME, paid: 70, at: 6 },
    reserved: 70,
  },
  {
    seq: 9,
    about: 'drawing',
    room: '3/1/1',
    receipt: { by: OTHER, paid: 80, at: 7 },
    reserved: 80,
  },
  {
    seq: 10,
    about: 'drawing',
    room: '4/1/1',
    receipt: { by: ME, paid: 30, at: 8 },
    reserved: 30,
    fate: 'hidden',
    redrawn: 80,
  },
  {
    seq: 11,
    about: 'drawing',
    room: '4/2/1',
    receipt: { by: ME, paid: 9, at: 9 },
    reserved: 0,
    creature: 'somebody',
  },
  {
    seq: 12,
    about: 'pen',
    ...pick(PEN, 'room'),
    receipt: { by: ME, paid: 19, at: 10 },
  },
  scoresOn('13/4/5/2', ME, OTHER),
  scoresOn('13/4/6/0', OTHER),
  scoresOn('arcade', ME),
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
      sheets: new Map([['20/9/9', 77]]),
      pens: new Set([PEN.room]),
      drawings: new Map([
        ['3/0/1', untouched(6)],
        ['3/1/1', untouched(7)],
        ['4/1/1', { ...untouched(8), fate: 'hidden', redrawn: 80 }],
        ['4/2/1', { ...untouched(9), creature: 'somebody' }],
      ]),
    });
  });

  it('has what was undone as rolled, beside what was not', () => {
    const undone = [
      'find/9/1/2',
      'room/9/1/2',
      'haunted-sheet/20/9/9',
      `pen/${PEN.room}`,
      'drawing/3/0/1',
      'drawing/4/1/1',
      'drawing/4/2/1',
      'scores/13/4/5/2/1/jump by touch',
      'scores/arcade/1/jump by touch',
      `player/${ME}`,
    ].map((thing, i): Entry => ({ seq: 14 + i, about: 'undone', thing }));
    const after = overlaid(LEDGER, undone);
    const { mannequins } = alteredBy(LEDGER);
    assert.deepEqual(alteredBy(after), {
      ...UNALTERED,
      sold: new Map([['9/1/3', { mount: MOUNT, owner: OTHER }]]),
      mannequins,
      drawings: new Map([['3/1/1', untouched(7)]]),
    });
    assert.deepEqual(purseOf(after, ME), purseOf(new Map(), ME));
  });

  it('leaves the world as rolled where the ledger is empty', () => {
    assert.deepEqual(alteredBy(new Map()), UNALTERED);
  });
});

describe('cubonsWith', () => {
  it('is all a player can redeem, has a sheet for or has pinned a drawing with, and nobody else’s', () => {
    const others: Entry = {
      seq: 20,
      about: 'player',
      player: OTHER,
      balance: 0,
      matchboxes: [],
      hauntedSheets: [SHEET, { ...SHEET, beat: 78, cubon: 'run-1' }],
      cubons: [{ id: 'run-2', passed: 1 }],
    };
    const pinned: Entry = {
      seq: 21,
      about: 'drawing',
      room: '20/1/1',
      receipt: { by: OTHER, paid: 0, at: 9 },
      reserved: 0,
      cubon: 'run-3',
    };
    const ledger = overlaid(LEDGER, [others, pinned]);
    assert.deepEqual(
      cubonsWith(ledger, OTHER),
      new Set(['run-1', 'run-2', 'run-3']),
    );
    assert.deepEqual(cubonsWith(ledger, ME), new Set([CUBON.id]));
    assert.deepEqual(cubonsWith(ledger, 'n'.repeat(43)), new Set());
  });
});

describe('purseOf', () => {
  it('is that player’s cubles, those their drawings still hold, things, rooms and what they left in others', () => {
    assert.deepEqual(purseOf(LEDGER, ME), {
      balance: 40,
      reserved: 100,
      matchboxes: [{ room: '9/1/2', matches: 3 }],
      pens: [PEN],
      sheets: [SHEET],
      cubons: [CUBON],
      holdings: new Map([['9/1/2', MOUNT]]),
      deeds: new Map([
        ['3/0/1', [{ about: 'drawing' }]],
        ['4/1/1', [{ about: 'drawing' }]],
        ['4/2/1', [{ about: 'drawing' }]],
        [
          '13/4/5',
          [{ about: 'scores', machine: '13/4/5/2', text: 'jump by touch' }],
        ],
      ]),
    });
  });

  it('is empty for a player with no entry yet', () => {
    assert.deepEqual(purseOf(new Map(), OTHER), {
      balance: 0,
      reserved: 0,
      matchboxes: [],
      pens: [],
      sheets: [],
      cubons: [],
      holdings: new Map(),
      deeds: new Map(),
    });
  });
});
