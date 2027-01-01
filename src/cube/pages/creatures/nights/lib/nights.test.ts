import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { restroomTime, STIRS_BEFORE } from '@/cube/entities/world';

import { ASKED_FOR, isAmong, nightsFrom, stateOf } from './nights';

const NOW = Date.UTC(2026, 11, 29, 12);
const MINUTE = 60_000;
const PACES = [false, true].map((isBackwards) => ({
  speedup: 16,
  stoodAt: 7,
  isBackwards,
}));

describe('the nights of a restroom', () => {
  it('are when its clock says so, whichever way that goes', () => {
    for (const pace of PACES) {
      const at = (epochMs: number) => restroomTime(pace, { epochMs });
      for (const { stirsAt, outAt, backAt } of nightsFrom(
        pace,
        { epochMs: NOW },
        5,
      )) {
        assert.ok(Math.abs(at(stirsAt).untilNight - STIRS_BEFORE) < 1e-6);
        assert.equal(at(outAt - 1000).throughNight, null);
        assert.ok((at(outAt + 1000).throughNight ?? 1) < 0.01);
        assert.ok((at(backAt - 1000).throughNight ?? 0) > 0.99);
        assert.equal(at(backAt + 1000).throughNight, null);
      }
    }
  });

  it('begin with the one going on, or else the next', () => {
    for (const pace of PACES) {
      for (let epochMs = NOW; epochMs < NOW + 200 * MINUTE; epochMs += MINUTE) {
        const [first, second] = nightsFrom(pace, { epochMs }, 2);
        assert.ok(first && second);
        assert.ok(first.backAt >= epochMs && first.backAt < second.stirsAt);
        const isNight = restroomTime(pace, { epochMs }).throughNight !== null;
        assert.equal(first.outAt <= epochMs, isNight);
      }
    }
  });

  it('have a creature awake while it is out, and soon to be for the hour before', () => {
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
    assert.equal(stateOf(night, night.outAt), 'out');
  });
});
