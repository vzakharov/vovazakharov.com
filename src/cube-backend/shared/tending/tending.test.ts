import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { z } from 'zod';

import {
  MOST_JOTTED,
  NOBODYS_ID,
  PIN_LICENCE,
} from '@/cube/shared/backend-protocol';

import { signed } from '@/cube-backend/shared/crypto';

import {
  type Brought,
  signedTending,
  type Tending,
  tendingIn,
} from './tending';

const SECRET = 'a-secret-of-at-least-thirty-two-characters';
const NOW = new Date('2026-12-28T12:00:00Z');
const HIDE: Tending = { room: '20/3/3', seq: 41, fate: 'hidden' };
const BROUGHT: Brought = {
  by: 'm'.repeat(43),
  at: 5000,
  licence: PIN_LICENCE,
  strokes: [{ kind: 'marker', ink: 0, points: [7, 7] }],
};

const minutesOn = (minutes: number): Date =>
  new Date(NOW.getTime() + minutes * 60_000);

describe('a signed tending', () => {
  it('says what it was signed to say, for five minutes', async () => {
    const token = await signedTending(SECRET, HIDE, NOW);
    assert.deepEqual(await tendingIn(SECRET, token, minutesOn(4.9)), HIDE);
    assert.equal(await tendingIn(SECRET, token, minutesOn(5)), null);
  });

  it('says what of another world’s to hang, and whose it is', async () => {
    const said: Tending = { room: '20/3/3', brought: BROUGHT };
    const token = await signedTending(SECRET, said, NOW);
    assert.deepEqual(await tendingIn(SECRET, token, NOW), said);
  });

  it('says nothing under another secret, or with no signature', async () => {
    const forged = await signedTending(`${SECRET}!`, HIDE, NOW);
    const [body = ''] = (await signedTending(SECRET, HIDE, NOW)).split('.');
    const said = await Promise.all(
      [forged, body, `${body}.`, ''].map(async (token) =>
        tendingIn(SECRET, token, NOW),
      ),
    );
    assert.deepEqual(said, [null, null, null, null]);
  });

  it('says nothing of a drawing it was not signed for', async () => {
    const [, seal = ''] = (await signedTending(SECRET, HIDE, NOW)).split('.');
    const other = await signedTending(SECRET, { ...HIDE, seq: 42 }, NOW);
    const [body = ''] = other.split('.');
    assert.equal(await tendingIn(SECRET, `${body}.${seal}`, NOW), null);
  });

  it('is no other token the server signs', async () => {
    const session = await signed(SECRET, 'session', HIDE, minutesOn(5));
    assert.equal(await tendingIn(SECRET, session, NOW), null);
  });

  it('is a mistake of whoever signed it where it asks for what no sheet holds', async () => {
    const points = Array.from({ length: MOST_JOTTED.points * 2 + 2 }, () => 1);
    const strokes = [{ kind: 'marker', ink: 0, points }];
    const wrong = [
      { room: '20/3/3', seq: 41, strokes },
      { ...HIDE, fate: 'burnt' },
      { ...HIDE, strokes: null },
      { room: '20/3/3', brought: { ...BROUGHT, by: NOBODYS_ID } },
      { room: '20/3/3', brought: { ...BROUGHT, licence: undefined } },
    ];
    await Promise.all(
      wrong.map(async (claims) => {
        const token = await signed(SECRET, 'tending', claims, minutesOn(5));
        await assert.rejects(tendingIn(SECRET, token, NOW), z.ZodError);
      }),
    );
  });
});
