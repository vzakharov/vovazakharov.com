import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { logger } from '@/backend/shared/log';
import { recorder } from '@/backend/shared/log/index.test-only';

import { base64url, base64urlBytes } from '@/cube/shared/backend-protocol';

import { keyed } from '@/cube-backend/shared/crypto';
import { UnverifiedError } from '@/cube-backend/shared/google';
import { type Bearer, sealed, SESSION_MS } from '@/cube-backend/shared/session';

import { accountsInMemory } from './accounts.test-kit';
import type { AccountRecord } from './record';
import { admitted, retired, type WithAccounts } from './rights';

const SECRET = 'a-secret-of-at-least-thirty-two-characters';
const NOW = new Date(Date.UTC(2026, 11, 11));
const [ANNA, BORIS] = ['google-id-of-anna', 'google-id-of-boris'];

const keyOf = (fill: number): string =>
  base64url(new Uint8Array(32).fill(fill));

let accounts: WithAccounts;
let records: Map<string, AccountRecord>;

beforeEach(() => {
  const { ask, ...kept } = accountsInMemory();
  accounts = { secret: SECRET, log: logger(recorder().sink, {}), ask };
  ({ records } = kept);
});

/** Signs `googleId` in with `key`, which their record has to admit. */
async function signedIn(googleId: string, key: string): Promise<Bearer> {
  const bearer = await admitted(accounts, googleId, key);
  assert.ok(typeof bearer !== 'string');
  return bearer;
}

const sessionOf = async (bearer: Bearer): Promise<string> =>
  sealed(SECRET, bearer, NOW);

describe('admitted', () => {
  it('makes the public ID of the secret, the Google account and the key', async () => {
    const { publicId } = await signedIn(ANNA, keyOf(1));
    assert.equal(
      publicId,
      await keyed(SECRET, 'id', ANNA, base64urlBytes(keyOf(1))),
    );
  });

  it('tells two Google accounts with one key apart, but marks the key alike', async () => {
    const anna = await signedIn(ANNA, keyOf(1));
    const boris = await signedIn(BORIS, keyOf(1));
    assert.notEqual(anna.publicId, boris.publicId);
    assert.equal(anna.mark, boris.mark);
  });

  it('says why the record refuses a key', async () => {
    await signedIn(ANNA, keyOf(1));
    assert.equal(await admitted(accounts, ANNA, keyOf(2)), 'other');
    await retired(accounts, ANNA, undefined, NOW);
    assert.equal(await admitted(accounts, ANNA, keyOf(1)), 'retired');
  });

  it('refuses a banned account the key it holds', async () => {
    await signedIn(ANNA, keyOf(1));
    for (const [address, record] of records)
      records.set(address, { ...record, banned: true });
    assert.equal(await admitted(accounts, ANNA, keyOf(1)), 'banned');
  });
});

describe('retired', () => {
  it('names the session’s player and the key’s mark, and retires the key', async () => {
    const anna = await signedIn(ANNA, keyOf(1));
    assert.deepEqual(
      await retired(accounts, ANNA, await sessionOf(anna), NOW),
      { marks: [anna.mark], account: anna.publicId, isBegunAnew: false },
    );
    assert.equal(await admitted(accounts, ANNA, keyOf(1)), 'retired');
  });

  it('takes the Google account alone, and then names no player', async () => {
    const { mark } = await signedIn(ANNA, keyOf(1));
    assert.deepEqual(await retired(accounts, ANNA, undefined, NOW), {
      marks: [mark],
      account: null,
      isBegunAnew: false,
    });
  });

  it('refuses the session of another account, both keeping their keys', async () => {
    const anna = await signedIn(ANNA, keyOf(1));
    await signedIn(BORIS, keyOf(2));
    const held = structuredClone([...records]);
    const session = await sessionOf(anna);
    assert.equal(await retired(accounts, BORIS, session, NOW), 'other');
    assert.deepEqual([...records], held);
  });

  it('throws for a session no longer good, rather than take it for none', async () => {
    const anna = await signedIn(ANNA, keyOf(1));
    const held = structuredClone([...records]);
    const later = new Date(NOW.getTime() + SESSION_MS + 1000);
    const expired = await sessionOf(anna);
    await assert.rejects(
      retired(accounts, ANNA, expired, later),
      UnverifiedError,
    );
    await assert.rejects(
      retired(accounts, ANNA, 'made.up', NOW),
      UnverifiedError,
    );
    await assert.rejects(retired(accounts, ANNA, '', NOW), UnverifiedError);
    assert.deepEqual([...records], held);
  });

  it('answers again for a key already retired, so a deletion can be finished', async () => {
    const anna = await signedIn(ANNA, keyOf(1));
    const session = await sessionOf(anna);
    const first = await retired(accounts, ANNA, session, NOW);
    assert.deepEqual(await retired(accounts, ANNA, session, NOW), first);
  });

  it('leaves the key of a player who began the account anew', async () => {
    const old = await signedIn(ANNA, keyOf(1));
    const session = await sessionOf(old);
    await retired(accounts, ANNA, session, NOW);
    const fresh = await signedIn(ANNA, keyOf(2));
    assert.deepEqual(await retired(accounts, ANNA, session, NOW), {
      marks: [old.mark],
      account: old.publicId,
      isBegunAnew: true,
    });
    assert.deepEqual(await signedIn(ANNA, keyOf(2)), fresh);
  });

  it('marks every key retired before, once the new player goes too', async () => {
    const old = await signedIn(ANNA, keyOf(1));
    await retired(accounts, ANNA, undefined, NOW);
    const fresh = await signedIn(ANNA, keyOf(2));
    const session = await sessionOf(fresh);
    assert.deepEqual(await retired(accounts, ANNA, session, NOW), {
      marks: [old.mark, fresh.mark],
      account: fresh.publicId,
      isBegunAnew: false,
    });
  });
});
