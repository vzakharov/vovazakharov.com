import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { WALL_HALF } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import type {
  InRoom,
  InRoomOf,
  Quad,
  Setting,
  Vec3,
} from '@/cube/entities/world';
import { equipped, groundIn } from '@/cube/features/decor';

import { inside } from '../../../scene/index.test-only';
import { type Front, frontsIn } from './fronts';
import { HER_HEIGHT } from './stances';
import { kickOf } from './stretches';

/** Rooms of many floors, each with all there is in it to be kept waiting by. */
const rooms = Array.from({ length: 60 }, (_, nth) => {
  const setting = inside({ n: 2 + nth, x: BigInt(7 * nth), y: 11n });
  const floor = groundIn(setting, { tall: HER_HEIGHT });
  const isReached = (at: InRoom) => floor.clearAt(at) > 0;
  return {
    setting,
    floor,
    fronts: frontsIn(setting, floor, isReached),
    ...equipped(setting, themeOf(setting.dress)),
  };
});

/** All her ticks on `front`, by their corners. */
const ticksOn = (front: Front, { room }: InRoomOf): Vec3[][] =>
  front.highs.map((hitsAt) => {
    const kick = kickOf({ front, hitsAt }, 0, room);
    return kick.does === 'kick'
      ? kick.tick.flatMap(({ corners }) => corners)
      : [];
  });

/** Whether `corner` is on a face, or within a hair of it. */
function isOn([u, up, v]: Vec3, { corners }: Quad): boolean {
  const hair = 0.003;
  return [u, up, v].every((is, axis) => {
    const along = corners.map((corner) => corner[axis] ?? 0);
    return is > Math.min(...along) - hair && is < Math.max(...along) + hair;
  });
}

/** Whether somewhere is on a wall that stands there, and not in the doorway of one. */
function isOnWall([u, v]: readonly [number, number], setting: Setting) {
  const { closed, doors } = setting;
  return [1 - u, 1 - v, u, v].some((off, side) => {
    const along = side % 2 === 0 ? v : u;
    const isDoorway = along > DOORWAY_CUT.from && along < DOORWAY_CUT.to;
    return (
      off > WALL_HALF &&
      off < WALL_HALF + 0.003 &&
      closed[side] === true &&
      !(doors[side] === true && isDoorway)
    );
  });
}

describe('what she is kept waiting by', () => {
  it('is found in most rooms, things and bare walls both', () => {
    const empty = rooms.filter(({ fronts }) => fronts.length === 0);
    assert.ok(empty.length < rooms.length / 4, String(empty.length));
    const keepers = new Set(
      rooms.flatMap(({ fronts }) => fronts.map(({ keeper }) => keeper)),
    );
    assert.ok(keepers.has('wall'));
    assert.ok(keepers.size > 8, [...keepers].join(', '));
  });

  it('is nobody who might answer a kick, and nothing that has no side to it', () => {
    for (const { keeper } of rooms.flatMap(({ fronts }) => fronts)) {
      assert.ok(!['mannequin', 'balloon', 'rug', 'curtain'].includes(keeper));
    }
  });

  it('has room before it for her to stand, facing it', () => {
    for (const { floor, fronts } of rooms) {
      for (const { stands } of fronts) {
        assert.ok(floor.clearAt(stands) > 0.09);
        assert.equal(stands.headYaw, stands.yaw);
      }
    }
  });

  it('takes a tick whole, on a face of its own or on the bare wall', () => {
    for (const { setting, fronts, quads } of rooms) {
      for (const front of fronts) {
        for (const corner of ticksOn(front, setting).flat()) {
          const [u, , v] = corner;
          const isHeld =
            front.keeper === 'wall'
              ? isOnWall([u, v], setting)
              : quads.some((quad) => isOn(corner, quad));
          assert.ok(isHeld, `${front.keeper} at ${corner.join(' ')}`);
        }
      }
    }
  });

  it('has its ticks one over another and never one on another', () => {
    for (const { setting, fronts } of rooms) {
      for (const front of fronts) {
        const spans = ticksOn(front, setting)
          .map((tick) => tick.map(([, up]) => up))
          .map((ups) => [Math.min(...ups), Math.max(...ups)] as const)
          .toSorted(([a], [b]) => a - b);
        for (const [nth, [low]] of spans.entries()) {
          assert.ok(nth === 0 || low > (spans[nth - 1]?.[1] ?? 0));
        }
      }
    }
  });
});
