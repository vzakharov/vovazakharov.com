import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Location } from '@/cube/shared/backend-protocol';

import { refusing, storageOf } from '../../storing.test-kit';
import { openLastPlaces } from './last-place';

const inside = (room: string): Location => ({
  room,
  u: 0.31,
  v: 0.72,
  yaw: 2,
  eyeAbove: 0.2,
  scale: 1,
});
const [HERE, THERE] = [inside('9/40/40'), inside('12/7/300')];

const LATER = 1000;

/** The places a browser with `storage` keeps, and whoever is signed in there. */
function browser(storage = storageOf()) {
  const signed: { in: string | null } = { in: null };
  const places = openLastPlaces(
    () => storage,
    () => signed.in,
  );
  return { storage, signed, ...places };
}

describe('where a player was last, as their browser has it', () => {
  it('is nowhere before a walk, and then where that was, visits later', () => {
    const { storage, last, walked } = browser();
    assert.equal(last(), null);
    walked()(HERE, 0);
    assert.deepEqual(last(), HERE);
    assert.deepEqual(browser(storage).last(), HERE);
  });

  it('may be the island', () => {
    const { last, walked } = browser();
    const keep = walked();
    keep(HERE, 0);
    keep('ashore', LATER);
    assert.equal(last(), 'ashore');
  });

  it('is written down once a second at most, and not while they stand still', () => {
    const { storage, last, walked } = browser();
    const keep = walked();
    keep(HERE, 0);
    keep(THERE, LATER - 1);
    assert.deepEqual(last(), HERE);
    keep(THERE, LATER);
    assert.deepEqual(last(), THERE);
    walked()(HERE, 0);
    keep(THERE, 5 * LATER);
    assert.deepEqual(last(), HERE);
    assert.equal(storage.held.size, 1);
  });

  it('is each player’s own', () => {
    const { signed, last, walked } = browser();
    signed.in = 'anna';
    walked()(HERE, 0);
    signed.in = 'boris';
    assert.equal(last(), null);
    walked()(THERE, 0);
    signed.in = 'anna';
    assert.deepEqual(last(), HERE);
  });

  it('is, for one who signs in, where they walked signed out, and nobody else’s after they walk on', () => {
    const { signed, last, walked } = browser();
    walked()(HERE, 0);
    signed.in = 'anna';
    assert.deepEqual(last(), HERE);
    walked()(THERE, 0);
    assert.deepEqual(last(), THERE);
    signed.in = null;
    assert.equal(last(), null);
  });

  it('follows a walk its player signs in on, and leaves it once they sign out', () => {
    const { signed, last, walked } = browser();
    const keep = walked();
    keep(HERE, 0);
    signed.in = 'anna';
    keep(HERE, LATER);
    assert.deepEqual(last(), HERE);
    signed.in = null;
    keep(THERE, 2 * LATER);
    assert.equal(last(), null);
  });

  it('is gone once forgotten', () => {
    const { signed, last, walked, forget } = browser();
    signed.in = 'anna';
    walked()(HERE, 0);
    forget('anna');
    assert.equal(last(), null);
  });

  it('is nowhere in a browser that keeps nothing, is full, or has it spoilt', () => {
    const refused = openLastPlaces(refusing, () => null);
    refused.walked()(HERE, 0);
    assert.equal(refused.last(), null);
    const full = browser();
    full.storage.isFull = true;
    full.walked()(HERE, 0);
    assert.equal(full.last(), null);
    for (const spoilt of ['{', '"abroad"', '{"room":"9/40/40"}']) {
      const storage = storageOf({ 'cube.place/nobody': spoilt });
      assert.equal(browser(storage).last(), null);
    }
  });
});
