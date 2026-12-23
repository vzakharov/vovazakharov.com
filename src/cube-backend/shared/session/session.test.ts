import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url } from '@/cube/shared/backend-protocol';

import { opened, sealed } from './session';

const SECRET = 'a-secret-of-at-least-thirty-two-characters';
const PLAYER = base64url(new Uint8Array(32).fill(7));
const OTHER = base64url(new Uint8Array(32).fill(8));
const NOW = new Date('2026-12-23T12:00:00Z');

const daysOn = (days: number): Date =>
  new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);

describe('a session', () => {
  it('opens to the player it was sealed for, for 30 days', async () => {
    const session = await sealed(SECRET, PLAYER, NOW);
    assert.equal(await opened(SECRET, session, daysOn(29.9)), PLAYER);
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

  it('opens to nobody from what is no session at all', async () => {
    const texts = ['', '.', PLAYER, `${PLAYER}.`, `.${PLAYER}`];
    const players = await Promise.all(
      texts.map(async (text) => opened(SECRET, text, NOW)),
    );
    assert.deepEqual(new Set(players), new Set([null]));
  });
});
