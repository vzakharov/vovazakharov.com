import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { minus, type Pose, type Quad, type Vec3 } from '@/cube/entities/world';

import { type Controls, handsPlaying } from './sight';

/** An eye that looks east and a little down at a panel. */
const pose: Pose = {
  n: 10,
  x: 3n,
  y: 4n,
  u: 0.4,
  v: 0.5,
  yaw: 0,
  elevation: -0.1,
  eyeAbove: 0.28,
  scale: 1,
};

const controls: Controls = {
  ball: [0.5, 0.215, 0.47],
  fingertip: [0.51, 0.202, 0.53],
  faces: [0, 1, 0],
};

/** How near `quads`' skin comes to `at`, in room sides. */
const nearest = (quads: readonly Quad[], at: Vec3): number =>
  Math.min(
    ...quads
      .filter(({ surface }) => surface === 'skin')
      .flatMap(({ corners }) =>
        corners.map((corner) => Math.hypot(...minus(corner, at))),
      ),
  );

describe('handsPlaying', () => {
  it('shows nothing of hands that have yet to come up', () => {
    assert.deepEqual(handsPlaying(pose, controls, 0), []);
  });

  it('has a finger where the button wants it', () => {
    const hands = handsPlaying(pose, controls, 1);
    assert.ok(nearest(hands, controls.fingertip) < 0.002);
  });

  it('keeps a hand on the ball wherever the stick takes it', () => {
    const { ball } = controls;
    const leant: Vec3 = [ball[0], ball[1], ball[2] - 0.008];
    const rest = nearest(handsPlaying(pose, controls, 1), ball);
    const gone = handsPlaying(pose, { ...controls, ball: leant }, 1);
    assert.ok(rest < 0.008);
    assert.ok(Math.abs(nearest(gone, leant) - rest) < 0.001);
  });
});
