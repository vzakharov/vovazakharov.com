import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type DoorWall,
  type Find,
  isSameWall,
  type Pose,
  type Shelf,
  type WallMounted,
} from '@/cube/entities/world';

import type { InHand } from '../../body';
import { EYE_HEIGHT, standingAt, type Ways } from '../../body/index.test-only';
import { FRAME, use } from '../../play.test-kit';
import { aimFor, aimOf, NONE_AROUND, type Pressable } from './aim';
import { play } from './play';

/** The east wall of floor 3's room (1, 2), a door. */
const DOOR: DoorWall = { n: 3, x: 1n, y: 2n, isEast: true };
const isDoor = (wall: DoorWall) => isSameWall(wall, DOOR);

/** The room's sign, on the same east wall, north of the doorway. */
const SIGN: WallMounted = { at: { u: 1, v: 0.5 }, facing: { u: -1, v: 0 } };

/** The room's shelf, on the same wall, just north of the doorway. */
const SHELF: Shelf = {
  mount: 'x-wall',
  at: { u: 1, v: 0.7 },
  facing: { u: -1, v: 0 },
};

const at = (u: number, v: number, yaw: number): Pose => ({
  n: 3,
  x: 1n,
  y: 2n,
  u,
  v,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw,
  elevation: 0,
});

const all: Pressable = { ...NONE_AROUND, shelf: null, sign: SIGN, isDoor };

describe('aimOf', () => {
  it('answers a phone within reach and looked at', () => {
    const rung = { ...all, sign: null, phone: [0.5, 0, 0.3] as const };
    assert.equal(aimOf(at(0.35, 0.3, 0), rung)?.at, 'phone');
    assert.equal(aimOf(at(0.35, 0.3, Math.PI), rung), null);
    assert.equal(aimOf(at(0.25, 0.3, 0), rung), null);
  });

  it('answers the door or the sign, whichever the gaze is nearer', () => {
    assert.equal(aimOf(at(0.7, 0.75, 0), all)?.at, 'door');
    assert.equal(aimOf(at(0.7, 0.75, -0.35), all)?.at, 'sign');
  });

  it('answers the pill or the door, whichever the gaze is nearer', () => {
    const shelved = { ...all, sign: null, shelf: SHELF };
    assert.equal(aimOf(at(0.82, 0.75, -0.1), shelved)?.at, 'pill');
    assert.equal(aimOf(at(0.82, 0.75, 0.4), shelved)?.at, 'door');
  });

  it('gives the opened door its wall, swinging away from the body', () => {
    const aim = aimOf(at(0.7, 0.75, 0), all);
    assert.ok(aim?.at === 'door');
    assert.ok(isSameWall(aim.door, DOOR));
    assert.equal(aim.door.toward, 1);
  });

  it('opens the door looked at, not the nearer one beside it', () => {
    const south: DoorWall = { ...DOOR, isEast: false };
    const cornered: Pressable = {
      ...NONE_AROUND,
      shelf: null,
      isDoor: (wall) => isDoor(wall) || isSameWall(wall, south),
    };
    const ten = (10 * Math.PI) / 180;
    const east = aimOf(at(0.7, 0.8, ten), cornered);
    assert.ok(east?.at === 'door' && isSameWall(east.door, DOOR));
    const looking = aimOf(at(0.7, 0.8, Math.PI / 2 - ten), cornered);
    assert.ok(looking?.at === 'door' && isSameWall(looking.door, south));
  });

  it('answers nothing out of reach, or with nothing there', () => {
    assert.equal(aimOf(at(0.2, 0.75, 0), all), null);
    assert.equal(
      aimOf(at(0.7, 0.75, 0), { ...NONE_AROUND, shelf: null }),
      null,
    );
  });
});

describe('aimFor', () => {
  const pose = at(0.35, 0.3, 0);
  const spot = [0.5, 0, 0.3] as const;
  const find: Find = {
    room: { n: 3, x: 1n, y: 2n },
    at: spot,
    yaw: 0,
    as: 'matches',
    matches: 2,
  };
  const held: InHand = {
    box: '9/0/1',
    next: null,
    state: 'fresh',
    stateFor: 1,
    caughtFor: 0,
    burnt: 0,
    flickedFor: null,
    handsUp: 1,
    away: false,
  };
  const around: Pressable = { ...NONE_AROUND, shelf: null };

  it('takes a find with a box out, until its match is struck', () => {
    const found = { ...around, find };
    for (const match of [null, held, { ...held, state: 'empty' } as const]) {
      assert.equal(aimFor({ pose, match }, found)?.at, 'find');
    }
    const match = { ...held, state: 'lit' } as const;
    assert.equal(aimFor({ pose, match }, found), null);
  });

  it('leaves a ringing phone to a body with nothing in its hands', () => {
    const rung = { ...around, phone: spot };
    assert.equal(aimFor({ pose, match: null }, rung)?.at, 'phone');
    assert.equal(aimFor({ pose, match: held }, rung), null);
  });
});

describe('play, pressed by a sign and a door', () => {
  const doored: Ways = {
    isOpenEast: () => false,
    isOpenSouth: () => false,
    isDoor,
  };

  it('opens the door only when it is the one faced', () => {
    const toDoor = play(
      standingAt(at(0.7, 0.75, 0)),
      use,
      FRAME,
      doored,
      null,
      { ...NONE_AROUND, sign: SIGN },
    );
    assert.ok(toDoor.door !== null);
    const toSign = play(
      standingAt(at(0.7, 0.75, -0.35)),
      use,
      FRAME,
      doored,
      null,
      { ...NONE_AROUND, sign: SIGN },
    );
    assert.equal(toSign.door, null);
  });
});
