import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import {
  DAY_HOURS,
  maze,
  mazeDoored,
  planted,
  type Quad,
  restroomsFrom,
  roomKey,
  type Setting,
  settingOf,
  traits,
  WALL_HALF,
  whenItSays,
} from '@/cube/entities/world';

import {
  type Bounds,
  boundsOf,
  clearZones,
  column,
  INSIDE,
  isClear,
  overlap,
  within,
} from '../../place';
import { clockHandQuads, type RestroomClock, restroomClockIn } from './clock';
import { restroomPlan } from './plan';
import {
  arrivedInStall,
  isInStall,
  pinSpotIn,
  restroomThings,
} from './restroom';

const FLOORS = [7, 10, 20, 27, 58];

/** How many restrooms of each floor are looked at. */
const COUNT = 60;

/** The most quads a restroom is made of: far over any other room's, since a closed one is drawn alone. */
const MOST_QUADS = 2600;

const rolled = maze(planted);
const walls = mazeDoored(rolled);
const found = traits(planted.seed);

const restrooms: Setting[] = FLOORS.flatMap((n) =>
  restroomsFrom(rolled, { n, x: 0n, y: 0n }, COUNT).map(({ room }) =>
    settingOf(walls, found, room, null),
  ),
);

describe('restroomThings', () => {
  it('fits every restroom with stalls and sinks', () => {
    assert.ok(restrooms.length > 200, String(restrooms.length));
    for (const setting of restrooms) {
      const { bank, sinks } = restroomPlan(setting);
      assert.ok(bank.stalls.length >= 2, `${String(setting.room.n)} stalls`);
      assert.ok(sinks.middles.length > 0);
    }
  });

  it('keeps everything inside the room and out of the way in', () => {
    for (const setting of restrooms) {
      const zones = clearZones(setting);
      for (const { thing, quads } of restroomThings(setting)) {
        for (const quad of quads) {
          const bounds = boundsOf([quad]);
          assert.ok(within(bounds, INSIDE), thing);
          // The drain is flush with the floor, to be walked over.
          assert.ok(thing === 'drain' || isClear(bounds, zones), thing);
        }
      }
    }
  });

  it('leaves the middle of the room to land in', () => {
    const middle = column(0.45, 0.45, 0.55, 0.55);
    for (const setting of restrooms) {
      for (const { thing, quads } of restroomThings(setting)) {
        if (thing === 'drain') continue;
        assert.ok(!overlap(boundsOf(quads), middle, -1e-6), thing);
      }
    }
  });

  it('stays within its budget', () => {
    for (const setting of restrooms) {
      const quads = restroomThings(setting).flatMap((each) => each.quads);
      assert.ok(quads.length <= MOST_QUADS, String(quads.length));
    }
  });

  it('always has a stall standing open, and differs from room to room', () => {
    const looks = new Set<string>();
    for (const setting of restrooms) {
      const { bank, sinks, urinals, hung } = restroomPlan(setting);
      assert.ok(bank.stalls.some(({ door }) => door.angle > 1));
      looks.add(
        JSON.stringify([
          bank.wall,
          bank.stalls.map(({ from, door }) => [from, door.angle]),
          sinks.middles,
          urinals?.middles ?? [],
          hung.map(({ as, midway }) => [as, midway]),
        ]),
      );
    }
    assert.equal(looks.size, restrooms.length);
  });

  it('is the same for the same setting', () => {
    for (const setting of restrooms.slice(0, 20)) {
      assert.deepEqual(restroomThings(setting), restroomThings(setting));
    }
  });
});

/** `setting`'s restroom's spot, and the point `out` metres before it, `[east, south]` in room sides. */
function spotOf(setting: Setting) {
  const spot = pinSpotIn(setting);
  assert.ok(spot !== null);
  const { at, facing } = spot;
  const before = (out: number) => ({
    u: at.u + (facing.u * out) / ROOM_METRES,
    v: at.v + (facing.v * out) / ROOM_METRES,
  });
  return { ...spot, before };
}

describe('pinSpotIn', () => {
  it('is on the tiles of every restroom, facing into it', () => {
    for (const setting of restrooms) {
      const { at, facing, before } = spotOf(setting);
      const { u, v } = before(0.5);
      assert.ok([u, v].every((along) => along > 0 && along < 1));
      const off = facing.u === 0 ? at.v : at.u;
      const offWall = Math.min(off, 1 - off);
      assert.ok(Math.abs(offWall - WALL_HALF) < 1e-9, String(off));
    }
  });

  it('is in plain sight from inside its stall and from before its open door', () => {
    const half = [0.105, 0.149];
    for (const setting of restrooms) {
      const { facing, hungAt, before } = spotOf(setting);
      const [near, far] = [before(0.002), before(2)];
      const [wide, tall] = half.map((each) => each / ROOM_METRES);
      assert.ok(wide !== undefined && tall !== undefined);
      const [du, dv] = [Math.abs(facing.v) * wide, Math.abs(facing.u) * wide];
      const seen: Bounds = {
        least: [
          Math.min(near.u, far.u) - du,
          hungAt - tall,
          Math.min(near.v, far.v) - dv,
        ],
        most: [
          Math.max(near.u, far.u) + du,
          hungAt + tall,
          Math.max(near.v, far.v) + dv,
        ],
      };
      for (const { thing, quads } of restroomThings(setting)) {
        for (const quad of quads) {
          assert.ok(!overlap(boundsOf([quad]), seen, -1e-6), thing);
        }
      }
    }
  });

  it('is reached from inside its stall alone', () => {
    for (const setting of restrooms) {
      const { before, ...spot } = spotOf(setting);
      assert.ok(isInStall(spot, before(0.5)));
      assert.ok(isInStall(spot, before(1.4)));
      assert.ok(!isInStall(spot, before(1.7)));
      assert.ok(!isInStall(spot, { u: 0.5, v: 0.5 }));
    }
  });

  it('is what whoever is brought into the stall looks at', () => {
    for (const setting of restrooms) {
      const { before: _, ...spot } = spotOf(setting);
      const pose = arrivedInStall(setting.room, spot);
      assert.ok(isInStall(spot, pose));
      assert.equal(roomKey(pose), roomKey(setting.room));
      const [du, dv] = [spot.at.u - pose.u, spot.at.v - pose.v];
      const ahead = du * Math.cos(pose.yaw) + dv * Math.sin(pose.yaw);
      assert.ok(Math.abs(ahead - Math.hypot(du, dv)) < 1e-9);
    }
  });

  it('is null in any other room', () => {
    const [setting] = restrooms;
    assert.ok(setting !== undefined);
    assert.equal(pinSpotIn({ ...setting, isRestroom: false }), null);
  });
});

function clockOf(setting: Setting): RestroomClock {
  const clock = restroomClockIn(setting);
  assert.ok(clock !== null);
  return clock;
}

/** All that moves on `clock`, when it is `oclock` some day. */
const movingAt = (clock: RestroomClock, oclock: number): Quad[] =>
  clockHandQuads(clock, {
    epochMs: whenItSays(clock.pace, oclock, { epochMs: 0 }),
  });

/** The hands of `clock`, which has a dial, slowest first, when it is `oclock` some day. */
function handsAt(clock: RestroomClock, oclock: number): Quad[][] {
  const quads = movingAt(clock, oclock);
  // A hand is a bar: six faces.
  return Array.from({ length: quads.length / 6 }, (_, hand) =>
    quads.slice(hand * 6, (hand + 1) * 6),
  );
}

const isDigital = ({ look }: RestroomClock): boolean => look.kind === 'digital';

const clocks = restrooms.map((setting) => clockOf(setting));
const dials = clocks.filter((clock) => !isDigital(clock));

/** How far over the clock's middle, in metres, a hand reaches, less how far under it. */
const upwards = ({ hungAt }: RestroomClock, hand: readonly Quad[]): number => {
  const { least, most } = boundsOf(hand);
  return (least[1] + most[1] - 2 * hungAt) * ROOM_METRES;
};

describe('restroomClockIn', () => {
  it('hangs a clock in every restroom, clear of all else in it', () => {
    let overSinks = 0;
    for (const setting of restrooms) {
      const clock = clockOf(setting);
      const things = restroomThings(setting);
      const own = things.flatMap(({ thing, quads }) =>
        thing === 'clock' ? quads : [],
      );
      assert.ok(own.length > 0);
      const bounds = boundsOf([...own, ...movingAt(clock, 9)]);
      assert.ok(within(bounds, INSIDE));
      for (const { thing, quads } of things) {
        if (thing === 'clock' || !overlap(boundsOf(quads), bounds)) continue;
        for (const quad of quads) {
          assert.ok(!overlap(boundsOf([quad]), bounds, -1e-6), thing);
        }
      }
      if (clock.hungAt > 0.4) overSinks += 1;
    }
    assert.ok(overSinks < restrooms.length / 2, String(overSinks));
  });

  it('is null in any other room', () => {
    const [setting] = restrooms;
    assert.ok(setting !== undefined);
    assert.equal(restroomClockIn({ ...setting, isRestroom: false }), null);
  });
});

describe('clockHandQuads', () => {
  it('tells one eight from the other by digits, and never by a dial', () => {
    assert.ok(dials.length > 0.7 * clocks.length);
    assert.ok(dials.length < 0.95 * clocks.length);
    for (const clock of clocks) {
      const [morning, evening] = [8, 20].map((oclock) =>
        movingAt(clock, oclock).flatMap(({ corners }) => corners.flat()),
      );
      assert.ok(morning && evening);
      const isSame =
        morning.length === evening.length &&
        morning.every((at, i) => Math.abs(at - (evening[i] ?? 0)) < 1e-6);
      assert.equal(isSame, !isDigital(clock));
    }
  });

  it('lights the segments of the digits it says', () => {
    for (const clock of clocks.filter((each) => isDigital(each))) {
      // 19:42, then 07:08.
      assert.equal(movingAt(clock, 19.71).length, 2 + 6 + 4 + 5);
      assert.equal(movingAt(clock, 7.14).length, 6 + 3 + 6 + 7);
    }
  });

  it('points up at noon and at midnight, and down at either six', () => {
    for (const clock of dials.slice(0, 20)) {
      for (const oclock of [0, DAY_HOURS / 2]) {
        const [hours, minutes] = handsAt(clock, oclock);
        assert.ok(hours && upwards(clock, hours) > 0.05);
        assert.ok(minutes && upwards(clock, minutes) > 0.09);
      }
      for (const oclock of [6, 18]) {
        const [hours, minutes] = handsAt(clock, oclock);
        assert.ok(hours && upwards(clock, hours) < -0.05);
        assert.ok(minutes && upwards(clock, minutes) > 0.09);
      }
      const [, halfPast] = handsAt(clock, 12.5);
      assert.ok(halfPast && upwards(clock, halfPast) < -0.09);
    }
  });

  it('goes the way a clock does', () => {
    for (const clock of dials.slice(0, 20)) {
      // Three is to the right of noon, as one facing the wall sees it.
      const [hand] = handsAt(clock, 15);
      assert.ok(hand);
      const { least, most } = boundsOf(hand);
      const along = clock.wall % 2 === 0 ? 2 : 0;
      const middle = ((least[along] + most[along]) / 2) * ROOM_METRES;
      const isBackwards = clock.wall === 1 || clock.wall === 2;
      const at = isBackwards ? ROOM_METRES - middle : middle;
      assert.ok(
        at - clock.midway > 0.02,
        `${String(clock.wall)} ${String(at)}`,
      );
    }
  });
});
