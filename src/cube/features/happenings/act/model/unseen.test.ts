import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { UNALTERED } from '@/cube/entities/ledger';

import { BEGAN, NONE_NEAR, settingOf } from '../../setting.test-kit';
import { playing } from '../../staging/index.test-only';
import { happening, phoneIn } from './happening';

const FLOOR = 4;

/** A room, and the second a phone starts ringing in it. */
function called() {
  for (let grain = 0; ; grain += 1) {
    const setting = settingOf(grain);
    for (let now = BEGAN; now < BEGAN + 4000; now += 10) {
      const plan = playing(setting, FLOOR, 'brief', now);
      if (plan?.kind === 'phone') return { setting, from: plan.sinceEpoch };
    }
  }
}

describe('phoneIn', () => {
  const { setting, from } = called();
  const ringing = (after: number) => phoneIn(setting, FLOOR, from + after);
  const seen = (after: number, offHook: boolean) =>
    happening(
      setting,
      FLOOR,
      { hour: 0, seconds: from + after },
      NONE_NEAR,
      UNALTERED.mannequins,
      offHook,
    );

  it('is where the ring is heard from, from the first ring to the last', () => {
    assert.deepEqual(ringing(0.5)?.phone, seen(0.5, false).sounds[0]?.source);
    assert.ok(ringing(17) !== null);
    assert.equal(ringing(-1), null);
    assert.equal(ringing(19), null);
  });

  it('tells the rings apart, the pause after one being its own', () => {
    assert.equal(ringing(0.5)?.ring, ringing(2.5)?.ring);
    assert.notEqual(ringing(2.5)?.ring, ringing(3.5)?.ring);
  });

  it('stands there for a while after its last ring', () => {
    assert.ok(seen(35, false).quads.length > 0);
    assert.deepEqual(seen(35, false).sounds, []);
  });

  it('is silent off the hook, and short of what is in the hand', () => {
    assert.deepEqual(seen(0.5, true).sounds, []);
    assert.equal(
      seen(0.5, true).quads.length,
      seen(0.5, false).quads.length / 2,
    );
  });
});
