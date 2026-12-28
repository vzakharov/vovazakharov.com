import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type DoorWall,
  type Find,
  isSameWall,
  type LooseSheet,
  type LyingPen,
  type Pose,
  type Shelf,
  type WallMounted,
} from '@/cube/entities/world';

import type { InHand } from '../../body';
import {
  EYE_HEIGHT,
  standingAt,
  takenOut,
  type Ways,
} from '../../body/index.test-only';
import { FRAME, use } from '../../play.test-kit';
import { aimFor, aimOf, NONE_AROUND, type Pressable, targetOf } from './aim';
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

/** Where a thing lies in the room for the taking. */
const LYING = {
  room: { n: 3, x: 1n, y: 2n },
  at: [0.5, 0, 0.3],
  yaw: 0,
} as const;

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

  it('answers a sheet of paper within reach on the floor', () => {
    const sheet: LooseSheet = { ...LYING, as: 'haunted-sheet', beat: 0 };
    const strewn = { ...all, sign: null, finds: [sheet] };
    assert.deepEqual(aimOf(at(0.35, 0.3, 0), strewn), {
      at: 'find',
      find: sheet,
    });
    assert.equal(aimOf(at(0.35, 0.3, Math.PI), strewn), null);
    assert.equal(aimOf(at(0.25, 0.3, 0), strewn), null);
  });

  it('answers the place for a drawing from before it, and not from behind', () => {
    const bare = { ...NONE_AROUND, shelf: null };
    const pinnable: Pressable = {
      ...bare,
      pin: { at: { u: 0.5, v: 0.3 }, facing: { u: -1, v: 0 } },
    };
    assert.equal(aimOf(at(0.35, 0.3, 0), pinnable)?.at, 'pin');
    assert.equal(aimOf(at(0.65, 0.3, Math.PI), pinnable), null);
    assert.equal(aimOf(at(0.01, 0.3, 0), pinnable), null);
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
  const spot = LYING.at;
  const find: Find = { ...LYING, as: 'matches', matches: 1 };
  const finds = [find];
  const held: InHand = { ...takenOut('9/0/1'), handsUp: 1 };
  const lit: InHand = { ...held, state: 'lit' };
  const around: Pressable = { ...NONE_AROUND, shelf: null };

  it('takes a find and answers a phone whatever is in the hands, a lit match too', () => {
    for (const match of [null, held, lit]) {
      const body = { pose, match };
      assert.equal(aimFor(body, { ...around, finds })?.at, 'find');
      assert.equal(aimFor(body, { ...around, phone: spot })?.at, 'phone');
    }
  });

  it('leaves a find by a mannequin alone while a match is to be put to them', () => {
    const both = { ...around, finds, chest: spot };
    assert.equal(aimFor({ pose, match: lit }, both), null);
    assert.equal(aimFor({ pose, match: null }, both)?.at, 'find');
  });

  it('tells a pen from the find it lies beside by which is looked at', () => {
    const pen: LyingPen = {
      ...LYING,
      at: [0.5, 0, 0.34],
      as: 'pen',
      kind: 'ballpoint',
      ink: 0,
    };
    const turned = at(0.35, 0.3, 0.3);
    const both = { ...around, finds: [find, pen] };
    const looked = (from: Pose) => aimFor({ pose: from, match: null }, both);
    assert.deepEqual(looked(pose), { at: 'find', find });
    assert.deepEqual(looked(turned), { at: 'find', find: pen });
    const mannequin = { ...both, chest: spot };
    assert.equal(aimFor({ pose: turned, match: lit }, mannequin), null);
  });
});

describe('targetOf', () => {
  const pose = at(0.35, 0.3, 0);
  const chest = [0.5, 0.2, 0.3] as const;
  const held: InHand = { ...takenOut('9/0/1'), handsUp: 1 };

  it('is a mannequin within reach, for a match lit or ready to be', () => {
    assert.equal(targetOf({ pose, match: held }, { chest }), chest);
    const match = { ...held, state: 'lit' } as const;
    assert.equal(targetOf({ pose, match }, { chest }), chest);
    assert.equal(targetOf({ pose: at(0.2, 0.3, 0), match }, { chest }), null);
  });

  it('is nothing with no match, or one not held up yet', () => {
    assert.equal(targetOf({ pose, match: null }, { chest }), null);
    const match = { ...held, handsUp: 0.5 };
    assert.equal(targetOf({ pose, match }, { chest }), null);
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
