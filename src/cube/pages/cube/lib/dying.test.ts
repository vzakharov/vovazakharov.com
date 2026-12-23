import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Pose } from '@/cube/entities/world';

import { DYING, dyingAt, dyingEye, eyeOf } from './dying';

const AT = { room: '9/4/4', v: 0.5, eyeAbove: 0.32, scale: 1, yaw: 0 };
const death = (u: number, off: number) => ({
  pose: { ...AT, u },
  by: { ...AT, u: u + off },
  at: 5000,
});

/** How far off its gaze `pose` has the body of a killer at `feet`. */
const offGaze = ({ u, v, yaw }: Pose, [x, , z]: readonly number[]) => {
  const turn = Math.atan2((z ?? 0) - v, (x ?? 0) - u) - yaw;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
};

describe('dyingAt', () => {
  const sample = Array.from({ length: 13 }, (_, step) => step / 10);

  it('has the eye on the face whichever way it was turned', () => {
    for (const yaw of [0, 1, Math.PI, -2]) {
      const killed = death(0.5, -0.16);
      const eye = { ...eyeOf(killed), yaw };
      for (const t of sample.filter((at) => at >= DYING.turned)) {
        const { pose, killer } = dyingAt(killed, eye, t, { still: false });
        assert.ok(offGaze(pose, killer.feet) < 0.02);
      }
    }
  });

  it('begins where both of them stood', () => {
    const killed = death(0.5, -0.16);
    const eye = { ...eyeOf(killed), yaw: 2 };
    const { pose, killer } = dyingAt(killed, eye, 0, { still: false });
    assert.equal(pose.yaw, 2);
    assert.ok(Math.abs(killer.feet[0] - 0.34) < 1e-9);
  });

  it('keeps the being within the walls of a player in a corner', () => {
    const killed = death(0.05, -0.04);
    for (const t of sample.filter((at) => at >= DYING.turned)) {
      const { killer } = dyingAt(killed, eyeOf(killed), t, { still: false });
      assert.ok(killer.feet[0] > 0.05 && killer.feet[0] < 0.95);
    }
  });

  it('moves neither the eye nor the face for who asks for stillness', () => {
    const killed = death(0.5, -0.16);
    const at = (t: number) =>
      dyingAt(killed, eyeOf(killed), t, { still: true });
    assert.deepEqual(at(0).pose, at(DYING.dark).pose);
    assert.deepEqual(at(0).killer, at(DYING.dark).killer);
  });
});

describe('dyingEye', () => {
  it('is where the player is, unless that is another room', () => {
    const killed = death(0.5, 0.16);
    const here = { ...eyeOf(killed), u: 0.52 };
    assert.equal(dyingEye(killed, here), here);
    assert.deepEqual(dyingEye(killed, { ...here, x: 5n }), eyeOf(killed));
  });
});
