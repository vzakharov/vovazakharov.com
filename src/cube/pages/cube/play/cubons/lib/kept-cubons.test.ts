import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { claimText, type Cubon } from '@/cube/shared/backend-protocol';

import { refusing, storageOf } from '../../../start/index.test-only';
import { cubonNews, openKeptCubons } from './kept-cubons';

const A: Cubon = { id: 'run-0', passed: 0 };
const B: Cubon = { id: 'run-1', passed: 3 };

const WHO = 'g'.repeat(43);
const claimOn = (cubon: Cubon): string =>
  claimText({ giver: WHO, ...cubon, seal: WHO });

const idsOf = (...cubons: Cubon[]): ReadonlySet<string> =>
  new Set(cubons.map(({ id }) => id));

/** A page of `player`'s on `storage`, and what it has to tell them. */
function pageOn(storage: Parameters<typeof openKeptCubons>[0], player = 'me') {
  const kept = openKeptCubons(storage, () => player);
  const news = (cubons: Cubon[], ...redeemed: Cubon[]) =>
    cubonNews(cubons, kept.kept(), idsOf(...cubons, ...redeemed));
  return { ...kept, news };
}

describe('what a player is told of their cubons', () => {
  it('is each one once, on whatever page of their browser', () => {
    const storage = storageOf();
    const page = pageOn(() => storage);
    assert.deepEqual(page.news([A]), { sent: [A], taken: null });
    page.tell([A]);
    assert.deepEqual(page.news([A, B]).sent, [B]);
    assert.deepEqual(pageOn(() => storage).news([A, B]).sent, [B]);
    assert.deepEqual(pageOn(() => storage, 'another').news([A]).sent, [A]);
  });

  it('is of one that has come back as of any other', () => {
    const { tell, news } = pageOn(() => storageOf());
    tell([A]);
    assert.deepEqual(news([{ ...A, passed: 2 }]).sent.length, 1);
  });

  it('is that somebody took one they shared here, once, and of no other that is gone', () => {
    const storage = storageOf();
    const { tellTaken, share, news } = pageOn(() => storage);
    assert.equal(news([B]).taken, null);
    share(claimOn(A));
    share(claimOn(A));
    assert.equal(news([A, B]).taken, null);
    assert.equal(pageOn(() => storage).news([B]).taken, claimOn(A));
    tellTaken(claimOn(A));
    assert.equal(news([B]).taken, null);
  });

  it('is of each one taken, one after another', () => {
    const { tellTaken, share, news } = pageOn(() => storageOf());
    const again = { ...A, passed: 2 };
    for (const cubon of [A, B, again]) share(claimOn(cubon));
    assert.equal(news([]).taken, claimOn(A));
    tellTaken(claimOn(A));
    assert.equal(news([]).taken, claimOn(B));
    tellTaken(claimOn(B));
    assert.equal(news([]).taken, null);
  });

  it('is still that it is taken after they hear of another they have been sent', () => {
    const { tell, share, news } = pageOn(() => storageOf());
    share(claimOn(A));
    assert.deepEqual(news([B]), { sent: [B], taken: claimOn(A) });
    tell([B]);
    assert.deepEqual(news([B]), { sent: [], taken: claimOn(A) });
  });

  it('is nothing of one they shared here and redeemed themselves, or have back', () => {
    const { share, news } = pageOn(() => storageOf());
    share(claimOn(A));
    assert.equal(news([], A).taken, null);
    assert.equal(news([{ ...A, passed: 2 }]).taken, null);
  });

  it('lasts until the page closes where the browser keeps nothing, and goes with the player', () => {
    const { tell, news } = pageOn(refusing);
    tell([A]);
    assert.deepEqual(news([A]).sent, []);
    const storage = storageOf({ 'cube.cubons/me': 'not JSON', other: 'x' });
    const page = pageOn(() => storage);
    assert.deepEqual(page.news([A]).sent, [A]);
    page.tell([A]);
    page.forget('me');
    assert.deepEqual([...storage.held.keys()], ['other']);
    assert.deepEqual(page.news([A]).sent, [A]);
  });
});
