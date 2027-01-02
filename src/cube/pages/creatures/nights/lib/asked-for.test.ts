import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wakingAt } from '@/cube/entities/world';

import { ASKED_FOR, isAmong } from './asked-for';

const MINUTE = 60_000;

describe('the creatures one asks to see', () => {
  it('have one awake while it is out, and soon to be for the hour before', () => {
    const night = {
      stirsAt: 50 * MINUTE,
      outAt: 60 * MINUTE,
      backAt: 90 * MINUTE,
    };
    const among = (now: number) =>
      ASKED_FOR.filter((askedFor) => isAmong(askedFor, night, now));
    assert.deepEqual(among(-1), ['all']);
    assert.deepEqual(among(0), ['all', 'soon']);
    assert.deepEqual(among(night.outAt - 1), ['all', 'soon']);
    assert.deepEqual(among(night.outAt), ['all', 'awake']);
    assert.equal(wakingAt(night, night.outAt), 'out');
  });
});
