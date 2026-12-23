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
import { WALK_STRIDE } from '@/cube/features/player';

import { beingHeard, type Body, gaits, showersNear } from './bodies-near';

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

const lit = (u: number, id = 'a', x = 4n): Body => ({
  id,
  at: {
    n: 9,
    x,
    y: 4n,
    room: `9/${String(x)}/4`,
    u,
    v: 0.5,
    yaw: 0,
    eyeAbove: 0.33,
    scale: 1,
  },
  being: { state: 'lit', since: SECONDS * 1000 },
});

describe('gaits', () => {
  it('counts a footfall a stride, from room to room, and none for a leap', () => {
    const walking = gaits();
    const gaitAt = (u: number, x = 4n) => walking([lit(u, 'a', x)])[0]?.gait;
    assert.equal(gaitAt(0.5), 0);
    assert.ok(Math.abs((gaitAt(0.8) ?? 0) - 0.3 / WALK_STRIDE) < 1e-9);
    const before = gaitAt(0.95) ?? 0;
    const across = gaitAt(0.05, 5n) ?? 0;
    assert.ok(Math.abs(across - before - 0.1 / WALK_STRIDE) < 1e-9);
    assert.equal(gaitAt(0.05, 9n), across);
  });

  it('leaves out whoever is a player', () => {
    const { id, at } = lit(0.5);
    assert.deepEqual(gaits()([{ id, at }]), []);
  });
});

describe('beingHeard', () => {
  it('gives a being one voice wherever it is', () => {
    const ear = poseIn({ n: 9, x: 4n, y: 4n }, 0.2, 0.5);
    const [near, sidesOff] = [lit(0.5), lit(0.5, 'a', 6n)].map((body) => {
      const [walking] = gaits()([body]);
      assert.ok(walking !== undefined);
      return beingHeard(ear, walking);
    });
    assert.equal(near?.seed, sidesOff?.seed);
    assert.ok(
      (sidesOff?.from.sidesOff ?? 0) > (near?.from.sidesOff ?? 0) + 1.9,
    );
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
