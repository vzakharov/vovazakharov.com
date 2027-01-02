import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

<<<<<<< HEAD:src/cube/entities/world/wall/model/nights.test.ts
import { nightsFrom, showingAt } from './nights';
import { restroomTime, STIRS_BEFORE } from './restroom-time';
=======
import { restroomTime, STIRS_BEFORE } from '@/cube/entities/world';

import { ASKED_FOR, isAmong, nightsFrom, stateOf } from './nights';
>>>>>>> origin/main:src/cube/pages/creatures/nights/lib/nights.test.ts

const NOW = Date.UTC(2026, 11, 29, 12);
const MINUTE = 60_000;
const PACES = [false, true].map((isBackwards) => ({
  speedup: 16,
  stoodAt: 7,
  isBackwards,
}));

/** Holds `told` to be the instant `due`, to the millisecond. */
function near(told: number, due: number): void {
  assert.ok(Math.abs(told - due) < 1);
}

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

<<<<<<< HEAD:src/cube/entities/world/wall/model/nights.test.ts
  it('are shown from the first stirring until five minutes before they end', () => {
    for (const pace of PACES) {
      const [night, next] = nightsFrom(pace, { epochMs: NOW }, 2);
      assert.ok(night && next);
      const endsAt = night.backAt - 5 * MINUTE;
      for (const epochMs of [NOW, night.stirsAt, night.outAt, endsAt - 1000]) {
        const showing = showingAt(pace, { epochMs });
        near(showing.stirsAt, night.stirsAt);
        near(showing.endsAt, endsAt);
      }
      for (const epochMs of [endsAt + 1000, night.backAt, night.backAt + 1000])
        near(showingAt(pace, { epochMs }).stirsAt, next.stirsAt);
    }
=======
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
>>>>>>> origin/main:src/cube/pages/creatures/nights/lib/nights.test.ts
  });
});
