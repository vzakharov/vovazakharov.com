import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url } from '@/cube/shared/backend-protocol';

import { keyed } from '@/cube-backend/shared/crypto';

import { type Bearer, opened, sealed } from './session';

const SECRET = 'a-secret-of-at-least-thirty-two-characters';
const bytes = (fill: number) => base64url(new Uint8Array(32).fill(fill));
const PLAYER: Bearer = { publicId: bytes(7), mark: bytes(17) };
const OTHER: Bearer = { publicId: bytes(8), mark: bytes(18) };
const NOW = new Date('2026-12-23T12:00:00Z');

const daysOn = (days: number): Date =>
  new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);

describe('a session', () => {
  it('opens to the player it was sealed for, for 30 days', async () => {
    const session = await sealed(SECRET, PLAYER, NOW);
    assert.deepEqual(await opened(SECRET, session, daysOn(29.9)), PLAYER);
    assert.equal(await opened(SECRET, session, daysOn(30)), null);
  });

  it('opens under no other secret', async () => {
    const session = await sealed(`${SECRET}!`, PLAYER, NOW);
    assert.equal(await opened(SECRET, session, NOW), null);
  });

  it('opens to nobody with one player’s claims under another’s seal', async () => {
    const [mine = ''] = (await sealed(SECRET, PLAYER, NOW)).split('.');
    const [, seal = ''] = (await sealed(SECRET, OTHER, NOW)).split('.');
    assert.equal(await opened(SECRET, `${mine}.${seal}`, NOW), null);
  });

  it('opens to nobody with no mark to end it by, though the seal is good', async () => {
    const claims = { publicId: bytes(7), exp: daysOn(1).getTime() };
    const body = base64url(new TextEncoder().encode(JSON.stringify(claims)));
    const session = `${body}.${await keyed(SECRET, 'session', body)}`;
    assert.equal(await opened(SECRET, session, NOW), null);
  });

  it('opens to nobody from what is no session at all', async () => {
    const texts = ['', '.', bytes(7), `${bytes(7)}.`, `.${bytes(7)}`];
    const players = await Promise.all(
      texts.map(async (text) => opened(SECRET, text, NOW)),
    );
    assert.deepEqual(new Set(players), new Set([null]));
  });
});
