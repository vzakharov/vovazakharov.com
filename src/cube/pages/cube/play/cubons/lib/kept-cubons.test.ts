import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Cubon } from '@/cube/shared/backend-protocol';
import type { Held } from '@/cube/entities/ledger';

import { refusing, storageOf } from '../../../start/index.test-only';
import { cubonNews, openKeptCubons } from './kept-cubons';

const A: Cubon = { id: 'run-0', passed: 0 };
const B: Cubon = { id: 'run-1', passed: 3 };
const BLANK = { room: '20/3/3', beat: 0 };

const holding = (cubons: Cubon[], ...redeemed: Cubon[]): Held => ({
  balance: 0,
  reserved: 0,
  matchboxes: [],
  pens: [],
  cubons,
  sheets: [BLANK, ...redeemed.map(({ id }) => ({ ...BLANK, cubon: id }))],
});

/** A page of `player`'s on `storage`, and what it has to tell them. */
function pageOn(storage: Parameters<typeof openKeptCubons>[0], player = 'me') {
  const kept = openKeptCubons(storage, () => player);
  const news = (...held: Parameters<typeof holding>) =>
    cubonNews(holding(...held), kept.kept());
  return { ...kept, news };
}

describe('what a player is told of their cubons', () => {
  it('is each one once, on whatever page of their browser', () => {
    const storage = storageOf();
    const page = pageOn(() => storage);
    assert.deepEqual(page.news([A]), { sent: [A], isTaken: false });
    page.tell(holding([A]));
    assert.deepEqual(page.news([A, B]).sent, [B]);
    assert.deepEqual(pageOn(() => storage).news([A, B]).sent, [B]);
    assert.deepEqual(pageOn(() => storage, 'another').news([A]).sent, [A]);
  });

  it('is of one that has come back as of any other', () => {
    const { tell, news } = pageOn(() => storageOf());
    tell(holding([A]));
    assert.deepEqual(news([{ ...A, passed: 2 }]).sent.length, 1);
  });

  it('is that somebody took one they shared here, and of no other that is gone', () => {
    const storage = storageOf();
    const { tell, share, news } = pageOn(() => storage);
    tell(holding([A, B]));
    assert.equal(news([B]).isTaken, false);
    share(A);
    share(A);
    assert.equal(news([A, B]).isTaken, false);
    assert.equal(pageOn(() => storage).news([B]).isTaken, true);
    tell(holding([B]));
    assert.equal(news([B]).isTaken, false);
  });

  it('is nothing of one they redeemed themselves, shared or not', () => {
    const { tell, share, news } = pageOn(() => storageOf());
    share(A);
    assert.equal(news([], A).isTaken, false);
    tell(holding([], A));
    // Its drawing hangs by now.
    assert.equal(news([]).isTaken, false);
  });

  it('lasts until the page closes where the browser keeps nothing, and goes with the player', () => {
    const { tell, news } = pageOn(refusing);
    tell(holding([A]));
    assert.deepEqual(news([A]).sent, []);
    const storage = storageOf({ 'cube.cubons/me': 'not JSON', other: 'x' });
    const page = pageOn(() => storage);
    assert.deepEqual(page.news([A]).sent, [A]);
    page.tell(holding([A]));
    page.forget('me');
    assert.deepEqual([...storage.held.keys()], ['other']);
    assert.deepEqual(page.news([A]).sent, [A]);
  });
});
