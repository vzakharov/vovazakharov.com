import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { refusing, storageOf } from '../../../start/index.test-only';
import { openAgreement } from './agreement';

/** What a browser with `storage` keeps of agreements to `licence`, and whoever is signed in there. */
function browser(storage = storageOf(), licence = 'CC0-1.0') {
  const signed: { in: string | null } = { in: 'anna' };
  const agreement = openAgreement(
    licence,
    () => storage,
    () => signed.in,
  );
  return { storage, signed, ...agreement };
}

describe('an agreement to give away whatever one pins', () => {
  it('is none until given, and holds for visits after', () => {
    const { storage, holds, agree } = browser();
    assert.equal(holds(), false);
    agree();
    assert.equal(holds(), true);
    assert.equal(browser(storage).holds(), true);
  });

  it('is each player’s own, and nobody’s signed out', () => {
    const { storage, signed, holds, agree } = browser();
    agree();
    signed.in = 'boris';
    assert.equal(holds(), false);
    signed.in = null;
    agree();
    assert.equal(holds(), false);
    assert.equal(storage.held.size, 1);
  });

  it('is to one licence, and has them asked again about another', () => {
    const { storage, agree } = browser();
    agree();
    assert.equal(browser(storage, 'CC-BY-4.0').holds(), false);
  });

  it('is gone with the rest of what is kept about a player', () => {
    const { storage, holds, agree, forget } = browser();
    agree();
    forget('anna');
    assert.equal(holds(), false);
    assert.equal(storage.held.size, 0);
  });

  it('is asked for every time in a browser that keeps nothing or is full', () => {
    const refused = openAgreement('CC0-1.0', refusing, () => 'anna');
    refused.agree();
    assert.equal(refused.holds(), false);
    const full = browser();
    full.storage.isFull = true;
    full.agree();
    assert.equal(full.holds(), false);
  });
});
