import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  type DoorWall,
  isSameWall,
  leafLine,
  type Pose,
} from '@/cube/entities/world';

import { ahead, FRAME, NEAR, play, use } from '../../play/index.test-only';
import { closedWalls } from './body';
import {
  doorsFaced,
  isCarried,
  LEAF_SWING,
  leafAngle,
  OPEN_ANGLE,
  type OpenDoor,
  stillHeld,
  swung,
  type Ways,
} from './door';
import { type Player, standingAt } from './player';
import { STILL } from './step';

/** The east wall of floor 3's room (1, 2), a door. */
const DOOR: DoorWall = { n: 3, x: 1n, y: 2n, isEast: true };

/** Every wall closed, that one a door. */
const doored: Ways = {
  isOpenEast: () => false,
  isOpenSouth: () => false,
  isDoor: (wall) => isSameWall(wall, DOOR),
};

/** A body in the door's west room, level with the doorway, looking east at it. */
const facing = (over: Partial<Pose> = {}): Pose => ({
  n: 3,
  x: 1n,
  y: 2n,
  u: 0.8,
  v: DOORWAY_CUT.middle,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
  elevation: 0,
  ...over,
});

/** The door as somebody else has it, its leaf turned to `angle` into the east room. */
const pushed = (angle: number) => ({ ...DOOR, toward: 1 as const, angle });

const opened: OpenDoor = { ...DOOR, toward: 1, openFor: 0, shutAt: null };

function played(
  player: Player,
  input: typeof STILL,
  seconds: number,
  walls: Ways = doored,
): Player {
  let now = player;
  for (let t = 0; t < seconds; t += FRAME) {
    now = play(now, input, FRAME, walls, null);
  }
  return now;
}

describe('leafAngle', () => {
  it('swings open over LEAF_SWING, and back once it shuts', () => {
    assert.equal(leafAngle(opened), 0);
    const half = leafAngle({ ...opened, openFor: LEAF_SWING / 2 });
    assert.ok(half > 0 && half < OPEN_ANGLE);
    assert.equal(leafAngle({ ...opened, openFor: LEAF_SWING }), OPEN_ANGLE);
    const shutting = { ...opened, openFor: 5, shutAt: 4 };
    assert.equal(leafAngle({ ...shutting, openFor: 4 }), OPEN_ANGLE);
    assert.ok(
      Math.abs(leafAngle({ ...shutting, openFor: 4 + LEAF_SWING })) < NEAR,
    );
  });
});

describe('doorsFaced', () => {
  const isDoor = doored.isDoor ?? (() => false);

  it('yields the door the body reaches and faces, away from it', () => {
    const [door, ...rest] = doorsFaced(facing(), isDoor);
    assert.ok(door !== undefined && isSameWall(door, DOOR));
    assert.equal(door.toward, 1);
    assert.deepEqual(rest, []);
  });

  it('swings into the west room when opened from the east', () => {
    const east = facing({ x: 2n, u: 0.2, yaw: Math.PI });
    const [door] = doorsFaced(east, isDoor);
    assert.ok(door !== undefined && isSameWall(door, DOOR));
    assert.equal(door.toward, -1);
  });

  it('yields every door in reach, the nearer not hiding the other', () => {
    const south: DoorWall = { ...DOOR, isEast: false };
    const both = (wall: DoorWall) =>
      isSameWall(wall, DOOR) || isSameWall(wall, south);
    const corner = facing({ u: 0.7, v: 0.8, yaw: Math.PI / 4 });
    const walls = doorsFaced(corner, both).map(({ isEast }) => isEast);
    assert.equal(walls.length, 2);
    assert.ok(walls.includes(true) && walls.includes(false));
  });

  it('yields nothing turned away, out of reach, or at a plain wall', () => {
    assert.deepEqual(doorsFaced(facing({ yaw: Math.PI }), isDoor), []);
    assert.deepEqual(doorsFaced(facing({ u: 0.3 }), isDoor), []);
    assert.deepEqual(
      doorsFaced(facing(), () => false),
      [],
    );
  });
});

describe('swung', () => {
  it('stays open within reach, shuts out of it, and is gone once shut', () => {
    const near = swung(opened, facing(), 3);
    assert.equal(near?.shutAt, null);
    const away = swung(opened, facing({ u: 0.2 }), 3);
    assert.ok(away !== null);
    assert.equal(away.shutAt, 3);
    assert.notEqual(swung(away, facing({ u: 0.2 }), LEAF_SWING / 2), null);
    assert.equal(swung(away, facing({ u: 0.2 }), LEAF_SWING + FRAME), null);
  });

  it('is gone as soon as the body is on another floor', () => {
    assert.equal(swung(opened, facing({ n: 4 }), FRAME), null);
  });
});

describe('stillHeld', () => {
  const held = { ...opened, openFor: 2 };

  it('keeps a door held while its wall is a door', () => {
    assert.equal(stillHeld(held, doored.isDoor), held);
    assert.equal(stillHeld(null, doored.isDoor), null);
  });

  it('begins to shut a door whose wall has stopped being one', () => {
    assert.deepEqual(
      stillHeld(held, () => false),
      { ...held, shutAt: 2 },
    );
  });

  it('leaves a door already shutting as it was', () => {
    const shutting = { ...held, shutAt: 1 };
    assert.equal(
      stillHeld(shutting, () => false),
      shutting,
    );
  });
});

describe('closedWalls with a door ajar', () => {
  it('keeps the wall either side of the doorway, and the leaf', () => {
    const ajar = { ...DOOR, toward: 1 as const, angle: OPEN_ANGLE };
    const onDoor = closedWalls(facing(), { ...doored, ajar }).filter(
      ({ a, b }) => a.u === 1 && b.u === 1 && a.v >= 0 && b.v <= 1,
    );
    assert.deepEqual(
      onDoor.map(({ a, b }) => [a.v, b.v]),
      [
        [0, DOORWAY_CUT.from],
        [DOORWAY_CUT.to, 1],
      ],
    );
    const leaf = closedWalls(facing(), { ...doored, ajar })[0];
    assert.ok(leaf !== undefined);
    assert.ok(Math.abs(leaf.b.u - (1 + leafLine(ajar).edge[1])) < NEAR);
  });
});

describe('play with a door', () => {
  it('walks into a shut door, and through it once the hand opens it', () => {
    const start = standingAt(facing());
    assert.equal(played(start, ahead, 1).pose.x, 1n);
    const pressed = play(start, use, FRAME, doored, null);
    assert.ok(pressed.door !== null);
    const through = played(played(pressed, STILL, LEAF_SWING), ahead, 1);
    assert.equal(through.pose.x, 2n);
  });

  it('shuts the door behind the body once it is out of reach', () => {
    const pressed = play(standingAt(facing()), use, FRAME, doored, null);
    const through = played(played(pressed, STILL, LEAF_SWING), ahead, 1);
    assert.notEqual(through.door?.shutAt ?? null, null);
    const later = played(through, STILL, LEAF_SWING);
    assert.equal(later.door, null);
    assert.equal(played(later, { ...ahead, walk: -1 }, 2).pose.x, 2n);
  });
});

describe('play with a door somebody else has open', () => {
  const open: Ways = { ...doored, pushed: pushed(OPEN_ANGLE) };

  it('goes through it with no press of the hand', () => {
    assert.equal(played(standingAt(facing()), ahead, 1, open).pose.x, 2n);
  });

  it('goes through it while its leaf still swings at the body', () => {
    let now = standingAt(facing());
    for (let t = 0; t < 1; t += FRAME) {
      const angle = OPEN_ANGLE * Math.min(1, t + FRAME);
      const swinging = { ...pushed(angle), toward: -1 as const };
      now = play(now, ahead, FRAME, { ...doored, pushed: swinging }, null);
    }
    assert.equal(now.pose.x, 2n);
  });

  it('takes no hold of it from afar, nor of a shut one', () => {
    const afar = standingAt(facing({ u: 0.6 }));
    assert.equal(played(afar, STILL, FRAME, open).door, null);
    const shut: Ways = { ...doored, pushed: pushed(0) };
    const at = played(standingAt(facing()), ahead, 1, shut);
    assert.equal(at.door, null);
    assert.equal(at.pose.x, 1n);
  });

  it('holds it from where its leaf stands once at it, and lets it shut behind', () => {
    const half = { ...doored, pushed: pushed(OPEN_ANGLE / 2) };
    const near = standingAt(facing({ u: 0.85 }));
    const { door } = play(near, STILL, FRAME, half, null);
    assert.ok(door !== null);
    assert.ok(leafAngle(door) >= OPEN_ANGLE / 2 - NEAR);
    // Whoever opened it is gone, and it has shut behind them.
    const kept = played({ ...near, door }, STILL, 5);
    assert.equal(kept.door?.shutAt, null);
    const through = played(kept, ahead, 1);
    assert.equal(through.pose.x, 2n);
    assert.equal(played(through, STILL, 2 * LEAF_SWING).door, null);
  });

  it('leaves the one the body holds as it is, unless the other is wider', () => {
    const held = { ...standingAt(facing({ u: 0.85 })), door: opened };
    const wide = { ...held, door: { ...opened, openFor: 2 } };
    const { door } = play(wide, STILL, 0, open, null);
    assert.equal(door?.openFor, 2);
    const widened = play(held, STILL, 0, open, null).door;
    assert.ok(widened !== null);
    assert.ok(Math.abs(leafAngle(widened) - OPEN_ANGLE) < NEAR);
  });

  it('is opened on by the hand from where its leaf stands, the way it swings', () => {
    const ajar = { ...pushed(OPEN_ANGLE / 2), toward: -1 as const };
    const { door } = play(
      standingAt(facing({ u: 0.7 })),
      use,
      0,
      { ...doored, pushed: ajar },
      null,
    );
    assert.ok(door !== null);
    assert.equal(door.toward, -1);
    assert.ok(Math.abs(leafAngle(door) - OPEN_ANGLE / 2) < NEAR);
  });
});

describe('play with a portal door', () => {
  /** A south wall five floors down, which the door leads to and back from. */
  const FAR: DoorWall = { n: 8, x: 4n, y: 6n, isEast: false };
  const portal: Ways = {
    ...doored,
    isDoor: (wall) => isSameWall(wall, DOOR) || isSameWall(wall, FAR),
    beyond: ({ toward, ...wall }) => {
      if (isSameWall(wall, DOOR)) return { ...FAR, toward };
      return isSameWall(wall, FAR) ? { ...DOOR, toward } : null;
    },
  };
  const open = played(
    play(standingAt(facing()), use, FRAME, portal, null),
    STILL,
    LEAF_SWING,
    portal,
  );

  it('comes out of the far door, turned as it is, the door open behind', () => {
    const through = played(open, ahead, 0.5, portal);
    const { n, x, y, v, yaw } = through.pose;
    assert.deepEqual({ n, x, y }, { n: 8, x: 4n, y: 7n });
    assert.ok(v > 0 && v < 0.5);
    assert.ok(Math.abs(yaw - Math.PI / 2) < NEAR);
    assert.ok(through.door !== null && isSameWall(through.door, FAR));
    assert.equal(through.door.toward, 1);
  });

  it('says so of the frame that carried it, and of no other', () => {
    let now = open;
    const carriedOn: number[] = [];
    for (let frame = 0; frame < 30; frame += 1) {
      const next = play(now, ahead, FRAME, portal, null);
      if (isCarried(now.pose, next)) carriedOn.push(frame);
      now = next;
    }
    assert.equal(carriedOn.length, 1);
  });

  it('walks back through to where it left', () => {
    const through = played(open, ahead, 0.3, portal);
    const back = played(through, { ...ahead, walk: -1 }, 0.6, portal);
    const { n, x, y } = back.pose;
    assert.deepEqual({ n, x, y }, { n: 3, x: 1n, y: 2n });
    assert.ok(back.door !== null && isSameWall(back.door, DOOR));
  });

  it('walks back through a far door shut for maintenance into the room behind it', () => {
    const shut: Ways = {
      ...portal,
      beyond: ({ toward, ...wall }) =>
        isSameWall(wall, DOOR) ? { ...FAR, toward } : null,
    };
    const through = played(open, ahead, 0.3, shut);
    assert.equal(through.pose.n, 8);
    const back = played(through, { ...ahead, walk: -1 }, 0.6, shut);
    const { n, x, y } = back.pose;
    assert.deepEqual({ n, x, y }, { n: 8, x: 4n, y: 6n });
    assert.ok(back.door !== null && isSameWall(back.door, FAR));
  });
});
