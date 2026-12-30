import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PORTALS, roomKey } from '@/cube/entities/world';

import { mannequinFeet } from './figures';
import { mannequinMet } from './meet';
import { mannequinIn } from './schedule';
import { NONE_NEAR, settingOf } from './setting.test-kit';

const NOW = 1_700_000_000;

/** A mannequin settled for good in each of forty rooms. */
const standing = Array.from({ length: 4000 }, (_, grain) => settingOf(grain))
  .map((setting) => ({
    setting,
    epochNow: NOW,
    portalNear: NONE_NEAR,
    mannequins: new Map([[roomKey(setting.room), 0]]),
  }))
  .filter(
    ({ setting, epochNow, mannequins }) =>
      mannequinIn(setting, setting.room.n, epochNow, mannequins) !== null,
  )
  .slice(0, 40);

describe('mannequinMet', () => {
  it('is on the near side of the mannequin, from all round it', () => {
    assert.ok(standing.length > 0);
    const offs = standing.flatMap((stands) => {
      const { setting, epochNow, mannequins } = stands;
      const plan = mannequinIn(setting, setting.room.n, epochNow, mannequins);
      assert.ok(plan !== null);
      const [x, , z] = mannequinFeet(setting, plan.chance);
      return [0, 1, 2, 3, 4, 5].map((turn) => {
        const [du, dv] = [Math.cos(turn), Math.sin(turn)];
        const met = mannequinMet(stands, { u: x + du * 0.3, v: z + dv * 0.3 });
        assert.ok(met !== null);
        const [east, south] = [met[0] - x, met[2] - z];
        const off = east * du + south * dv;
        assert.ok(Math.abs(east * dv - south * du) < 1e-9, 'on the way there');
        return off;
      });
    });
    // From half the body's depth, less its lean, to an arm held straight out.
    assert.ok(Math.min(...offs) > 0.01, String(Math.min(...offs)));
    assert.ok(Math.max(...offs) < 0.22, String(Math.max(...offs)));
    assert.ok(Math.max(...offs) > 0.05, 'farther out side-on');
  });

  it('is nowhere where none stands, none may be lit, or none shows yet', () => {
    const [stands] = standing;
    assert.ok(stands !== undefined);
    const from = { u: 0.5, v: 0.5 };
    const out = new Map([[roomKey(stands.setting.room), null]]);
    assert.equal(mannequinMet({ ...stands, mannequins: out }, from), null);
    const shallow = { ...stands.setting.room, n: PORTALS.first - 1 };
    const setting = { ...stands.setting, room: shallow };
    const mannequins = new Map([[roomKey(shallow), 0]]);
    const above = { ...stands, setting, mannequins };
    assert.ok(mannequinIn(setting, shallow.n, NOW, mannequins) !== null);
    assert.equal(mannequinMet(above, from), null);
    const unanswered = new Map<unknown, null>();
    const portalNear = () => unanswered.get(0);
    assert.equal(mannequinMet({ ...stands, portalNear }, from), null);
  });
});
