import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  base64url,
  type Entry,
  type Writing,
} from '@/cube/shared/backend-protocol';

import { bakedFrom, entriesIn, filed, keeping } from './kept-ledger';

const player = base64url(new Uint8Array(32).fill(1));
const numbered = (seq: number, writing: Writing): Entry => ({
  ...writing,
  seq,
});
const box = (seq: number, room: string): Entry =>
  numbered(seq, { about: 'matchbox', room });
const purse = (seq: number, balance: number): Entry =>
  numbered(seq, { about: 'player', player, balance, carries: {} });

const WORLD = [box(1, '3/1/1'), purse(3, 100), box(2, '2/0/1')];

describe('the kept ledger', () => {
  it('is a line an entry, by what each is about, and reads back', () => {
    const text = filed(WORLD);
    assert.deepEqual(
      entriesIn(text).map(({ seq }) => seq),
      [2, 1, 3],
    );
    assert.equal(text.split('\n').length, WORLD.length + 3);
    assert.equal(filed(WORLD.toReversed()), text);
    assert.deepEqual(entriesIn(filed([])), []);
  });

  it('follows a server that has gone on', () => {
    const later = [box(1, '3/1/1'), box(2, '2/0/1'), purse(4, 99)];
    assert.equal(keeping(WORLD, later), later);
    assert.equal(keeping([], later), later);
  });

  it('is not written over by a server that lost an entry, or went back', () => {
    assert.throws(() => keeping(WORLD, []), /lost 3 of the 3/);
    assert.throws(
      () => keeping(WORLD, [box(1, '3/1/1'), box(2, '2/0/1'), purse(2, 50)]),
      /lost 1 of the 3 entries kept, player/,
    );
  });

  it('is baked without anybody’s balance', () => {
    assert.deepEqual(
      bakedFrom(WORLD).map(({ about }) => about),
      ['matchbox', 'matchbox'],
    );
  });

  it('refuses a file that is no ledger', () => {
    assert.throws(() => entriesIn('{"error":"The cube’s server failed"}'));
    assert.throws(() => entriesIn('<html>'));
  });
});
