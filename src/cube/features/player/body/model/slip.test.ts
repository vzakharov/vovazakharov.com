import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { Pose, Spotted } from '@/cube/entities/world';

import {
  heldBack,
  isSliding,
  raised,
  type Slip,
  SLIP_TIME,
  slipAt,
  slipsAfter,
  slipTip,
  sunk,
} from './slip';
import { STILL } from './step';

/** A few thousand places to put a foot, in a few dozen rooms. */
const spots: Spotted[] = Array.from({ length: 6400 }, (_, nth) => ({
  n: 20,
  x: 264_378n + BigInt(Math.floor(nth / 256)),
  y: 261_227n,
  u: ((nth % 16) + 0.5) / 16,
  v: ((Math.floor(nth / 16) % 16) + 0.5) / 16,
}));

const shareSliding = (isRunning: boolean): number =>
  spots.filter((spot) => isSliding(slipAt(spot, isRunning, []))).length /
  spots.length;

const WORST: Slip = { leansTo: 1, howBad: 1, slidFor: 0 };
/** The worst slip at every hundredth of a second until it is over. */
const course = Array.from({ length: Math.round(SLIP_TIME * 100) }, (_, nth) => [
  { ...WORST, slidFor: nth / 100 },
]);

const POSE: Pose = {
  n: 20,
  x: 1n,
  y: 2n,
  u: 0.5,
  v: 0.5,
  yaw: 0,
  elevation: 0,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
};

describe('slipAt', () => {
  it('has a sleeper do the same to everyone who steps on it', () => {
    for (const spot of spots.slice(0, 64)) {
      const slip = slipAt(spot, false, []);
      assert.deepEqual(slipAt(spot, false, []), slip);
      assert.deepEqual(slipAt({ ...spot, u: spot.u + 0.01 }, false, []), slip);
    }
  });

  it('slides a foot seldom at a walk, and often at a run', () => {
    const [walking, running] = [shareSliding(false), shareSliding(true)];
    assert.ok(Math.abs(walking - 1 / 30) < 0.01, String(walking));
    assert.ok(Math.abs(running - 1 / 7) < 0.02, String(running));
  });

  it('goes either way, every other step a little crooked', () => {
    const slips = spots.map((spot) => slipAt(spot, true, []));
    const right = slips.filter(({ leansTo }) => leansTo === 1).length;
    assert.ok(Math.abs(right / slips.length - 0.5) < 0.05);
    for (const { howBad } of slips) {
      assert.ok(
        (howBad >= 0 && howBad <= 0.2) || (howBad >= 0.6 && howBad <= 1),
      );
    }
  });

  it('is milder at a walk than at a run, wherever the foot comes down', () => {
    for (const spot of spots) {
      const [walked, ran] = [false, true].map(
        (isRunning) => slipAt(spot, isRunning, []).howBad,
      );
      assert.ok(walked !== undefined && ran !== undefined);
      assert.ok(walked <= 0.6 * ran + 1e-9, `${walked} to ${ran}`);
    }
  });

  it('slides no second foot while the first does', () => {
    for (const spot of spots) {
      assert.ok(!isSliding(slipAt(spot, true, [WORST])));
    }
  });
});

describe('a slip', () => {
  it('throws the head its way, then a little the other, and leaves it level', () => {
    const tips = course.map((slips) => slipTip(slips));
    const [most, least] = [Math.max(...tips), Math.min(...tips)];
    assert.ok(most > 0.08 && most <= 0.1, String(most));
    assert.ok(least < -0.02 && least > -most / 2, String(least));
    assert.ok(tips.indexOf(most) < tips.indexOf(least));
    assert.equal(tips[0], 0);
    for (const [nth, tip] of tips.entries()) {
      assert.ok(Math.abs(tip - (tips[nth - 1] ?? 0)) < 0.02, 'no jump');
      const other = (course[nth] ?? []).map((slip) => ({
        ...slip,
        leansTo: -1 as const,
      }));
      assert.equal(slipTip(other) + tip, 0);
    }
    assert.ok(Math.abs(tips.at(-1) ?? 1) < 1e-3);
  });

  it('is over after SLIP_TIME', () => {
    const late = slipsAfter([WORST], SLIP_TIME - 0.01);
    assert.equal(late.length, 1);
    assert.deepEqual(slipsAfter(late, 0.02), []);
  });

  it('lowers the eye by some ten centimetres and gives them back', () => {
    const lows = course.map((slips) => {
      const low = sunk({ slips, pose: POSE });
      assert.ok(Math.abs(raised(low).pose.eyeAbove - EYE_HEIGHT) < 1e-12);
      return (EYE_HEIGHT - low.pose.eyeAbove) * 5;
    });
    const most = Math.max(...lows);
    assert.ok(most > 0.08 && most < 0.15, String(most));
    assert.equal(lows[0], 0);
    assert.ok(Math.abs(lows.at(-1) ?? 1) < 1e-3);
  });

  it('holds a body back as much whichever way it goes', () => {
    const slow = { slips: [{ ...WORST, slidFor: 0.2 }] };
    const ahead = heldBack({ ...STILL, walk: 1 }, slow);
    const across = heldBack({ ...STILL, walk: 1, strafe: 1 }, slow);
    assert.ok(ahead.walk > 0.3 && ahead.walk < 0.4);
    const pace = Math.hypot(across.walk, across.strafe);
    assert.ok(Math.abs(pace - ahead.walk) < 1e-12);
    const free = heldBack({ ...STILL, walk: 1 }, { slips: [] });
    assert.equal(free.walk, 1);
  });
});
