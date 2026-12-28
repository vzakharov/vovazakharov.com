import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { UNALTERED } from '@/cube/entities/ledger';
import { roomKey } from '@/cube/entities/world';

import { BEGAN, settingOf } from '../../setting.test-kit';
import { mannequinIn, playing } from './schedule';

const FLOOR = 40;

/** A room and a moment with a mannequin on show in it. */
function onShow() {
  for (let grain = 0; ; grain += 1) {
    const setting = settingOf(grain);
    for (let now = BEGAN; now < BEGAN + 40_000; now += 60) {
      const plan = playing(setting, FLOOR, 'lingering', now);
      if (plan?.kind === 'mannequin') return { setting, now, plan };
    }
  }
}

describe('mannequinIn', () => {
  const { setting, now, plan } = onShow();
  const key = roomKey(setting.room);
  const standing = (mannequins: ReadonlyMap<string, number | null>, at = now) =>
    mannequinIn(setting, FLOOR, at, mannequins);
  const after = plan.sinceEpoch + plan.lastsFor + 1;

  it('is the act on show, while it lasts', () => {
    assert.equal(standing(UNALTERED.mannequins)?.beat, plan.beat);
    assert.equal(standing(UNALTERED.mannequins, after), null);
  });

  it('is nobody in a room whose mannequin is out, whatever is scheduled', () => {
    assert.equal(standing(new Map([[key, null]])), null);
    assert.notEqual(standing(new Map([['1/0/0', null]])), null);
  });

  it('stands for good where it settled, as it stood in its act', () => {
    const settled = new Map([[key, plan.beat]]);
    for (const at of [now, after, after + 1e8]) {
      const stands = standing(settled, at);
      assert.ok(stands !== null);
      assert.equal(stands.sinceEpoch, plan.sinceEpoch);
      assert.equal(stands.lastsFor, Infinity);
      assert.equal(stands.chance('u'), plan.chance('u'));
    }
  });
});
