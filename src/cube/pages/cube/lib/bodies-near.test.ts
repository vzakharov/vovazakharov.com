import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  maze,
  mazeDoored,
  planted,
  type Pose,
  type Room,
  settingOf,
  traits,
} from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { beingsHeard, showersNear } from './bodies-near';
import type { Body } from './visitors';

const walls = mazeDoored(maze(planted.seed));
const rolled = traits(planted.seed);
const settingAt = (room: Room) => settingOf(walls, rolled, room, null);

const SECONDS = 1_700_000_000;

const poseIn = (room: Room, u: number, v: number): Pose => ({
  ...room,
  u,
  v,
  yaw: 0,
  elevation: 0,
  eyeAbove: 0.33,
  scale: 1,
});

const lit = (x = 4n): Body => ({
  id: 'a',
  gait: 0,
  at: {
    n: 9,
    x,
    y: 4n,
    room: `9/${String(x)}/4`,
    u: 0.5,
    v: 0.5,
    yaw: 0,
    eyeAbove: 0.33,
    scale: 1,
  },
  being: { state: 'lit', since: SECONDS * 1000 },
});

describe('beingsHeard', () => {
  const ear = poseIn({ n: 9, x: 4n, y: 4n }, 0.2, 0.5);

  it('gives a being one voice wherever it is', () => {
    const [near, sidesOff] = beingsHeard(ear, [lit(), lit(6n)]);
    assert.equal(near?.seed, sidesOff?.seed);
    assert.ok(
      (sidesOff?.from.sidesOff ?? 0) > (near?.from.sidesOff ?? 0) + 1.9,
    );
  });

  it('leaves out whoever is a player', () => {
    const { id, at, gait } = lit();
    assert.deepEqual(beingsHeard(ear, [{ id, at, gait }]), []);
  });
});

/** A room with a shower running at `SECONDS`, and the shower's foot. */
function showering() {
  for (let x = 0n; x < 40n; x += 1n) {
    for (let y = 0n; y < 40n; y += 1n) {
      const room = { n: SHOWER_FLOOR, x, y };
      const running = showerIn(settingAt(room), SHOWER_FLOOR, SECONDS);
      if (running !== null) return { room, ...running };
    }
  }
  throw new Error('no shower in sixteen hundred rooms');
}

describe('showersNear', () => {
  const { room, foot, until } = showering();
  const { n, x, y } = room;
  const mine = (ear: Pose, now = SECONDS) =>
    showersNear(settingAt)(ear, [], now).find(
      ({ id }) => id === `${String(n)}/${String(x)}/${String(y)}`,
    );

  it('hears one three rooms off, and until it stops', () => {
    const ear = poseIn({ n, x: x + 3n, y }, 0.5, 0.5);
    assert.ok((mine(ear)?.from.sidesOff ?? 0) > 2);
    assert.equal(mine(ear)?.taken, false);
    assert.equal(mine(ear, until + 1), undefined);
  });

  it('knows whether somebody stands in it', () => {
    assert.equal(mine(poseIn(room, foot[0], foot[2]))?.taken, true);
  });

  it('is asked nothing on a floor without them', () => {
    const ear = poseIn({ n: n - 1, x: 1n, y: 1n }, 0.5, 0.5);
    assert.deepEqual(showersNear(settingAt)(ear, [], SECONDS), []);
  });
});
