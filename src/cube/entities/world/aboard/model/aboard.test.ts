import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { METRE } from '@/cube/shared/lib/room-shape';

import { heightAt, LEVEL_FLOOR } from '../../footing';
import { trainsAt } from '../../line';
import type { Room } from '../../room';
import { COACH } from '../../train';
import {
  firstOf,
  isGoing,
  isStood,
  poseAt,
  seen,
  sideOf,
} from './aboard.test-kit';
import { besideCoaches, shutIn } from './alongside';
import { coachesOf } from './coach';
import { aboardAt, carriedBy } from './riding';
import { swayOf, thrownBy } from './sway';

/** A bed all over, as if every room were tracks from wall to wall. */
const SUNK = {
  ...LEVEL_FLOOR,
  sunk: [
    [
      { u: 0, v: 0 },
      { u: 1, v: 0 },
      { u: 1, v: 1 },
      { u: 0, v: 1 },
    ],
  ],
};
const overBed = (): typeof SUNK => SUNK;

describe('a carriage on its tracks', () => {
  const [service, train] = firstOf(seen(isStood));
  const coaches = coachesOf(service, 0, train, () => []);
  const [coach] = coaches;
  assert.ok(coach !== undefined);
  const openSide = coach.ajar[1] > 0 ? 1 : -1;
  const footingOf = besideCoaches(overBed, coaches);
  const heightOf = (spot: readonly [number, number]): number => {
    const pose = poseAt(coach, spot);
    return heightAt(footingOf(pose), pose);
  };

  it('has a floor level with the platform, and one over the gap at an open door', () => {
    for (const ahead of [-0.9, -0.45, 0, 0.45, 0.9])
      assert.equal(heightOf([ahead, 0.1]), 0);
    for (const door of [-COACH.doorway, COACH.doorway])
      assert.equal(heightOf([door, openSide * (COACH.half + 0.03)]), 0);
  });

  it('has none beside it where no door is, nor on the side away from the platform', () => {
    assert.ok(heightOf([0, openSide * (COACH.half + 0.03)]) < 0);
    const away = -openSide * (COACH.half + 0.03);
    assert.ok(heightOf([COACH.doorway, away]) < 0);
  });

  it('has walls but for its open doors, each length of them in one room', () => {
    const rooms = new Map<string, Room>();
    for (const one of coaches) {
      for (let ahead = -1.5; ahead <= 1.5; ahead += 0.25) {
        for (let right = -1; right <= 1; right += 0.25) {
          const pose = poseAt(one, [ahead, right]);
          rooms.set(`${pose.x}/${pose.y}`, pose);
        }
      }
    }
    const rails = [...rooms.values()].flatMap((room) => footingOf(room).rails);
    assert.equal(rails.length, coaches.length * 10);
  });

  it('leaves a room it is not in as it was', () => {
    const far = { ...poseAt(coach, [0, 0]), x: 0n, y: 0n };
    assert.equal(footingOf(far), SUNK);
    assert.equal(besideCoaches(overBed, []), overBed);
  });

  it('leaves the floors of the maze itself alone off the metro', () => {
    const elsewhere = { ...poseAt(coach, [0, 0]), n: 3 };
    assert.equal(footingOf(elsewhere), SUNK);
  });

  it('with its doors shut is all there is to stand on', () => {
    const inside = shutIn(coach);
    const pose = poseAt(coach, [0.3, 0]);
    assert.equal(heightAt(inside.footingOf(pose), pose), 0);
    assert.ok(inside.isOpenEast());
  });
});

describe('one who rides', () => {
  it('goes with the carriage, and turns as it turns', () => {
    const [service, train, epochMs] = firstOf(seen(isGoing));
    const [before] = coachesOf(service, 0, train, () => []);
    assert.ok(before !== undefined);
    const pose = poseAt(before, [0.31, -0.12]);
    const aboard = aboardAt([before], pose);
    assert.ok(aboard !== null);
    assert.ok(Math.abs(aboard.ahead - 0.31) < 1e-6);
    const same = carriedBy(before, aboard, pose);
    assert.ok(Math.abs(same.u - pose.u) < 1e-6);
    assert.ok(Math.abs(same.yaw - pose.yaw) < 1e-9);
    const [later] = trainsAt(service, sideOf, epochMs + 4000);
    const [after] = coachesOf(service, 0, later, () => []);
    assert.ok(after !== undefined);
    const carried = carriedBy(after, aboard, pose);
    assert.ok(carried.x !== pose.x || carried.y !== pose.y);
    const still = aboardAt([after], carried);
    assert.ok(still !== null);
    assert.ok(Math.abs(still.ahead - aboard.ahead) < 1e-6);
    assert.ok(Math.abs(still.turned - aboard.turned) < 1e-6);
  });

  it('is one only between its walls', () => {
    const [service, train] = firstOf(seen(isStood));
    const coaches = coachesOf(service, 0, train, () => []);
    const [coach] = coaches;
    assert.ok(coach !== undefined);
    const out = poseAt(coach, [COACH.doorway, COACH.half + 0.01]);
    assert.equal(aboardAt(coaches, out), null);
    const inside = { ...poseAt(coach, [0, 0]), n: 3 };
    assert.equal(aboardAt(coaches, inside), null);
  });
});

describe("a carriage's sway", () => {
  const first = { line: 0, train: 0, carriage: 0 } as const;

  it('is none at a stand, and never more than a bend is slowed for', () => {
    for (const [service, train, epochMs] of seen(() => true)) {
      const { push, thrown, knock } = swayOf(service, sideOf, first, epochMs);
      assert.ok(Math.abs(push[1]) < 0.4, `${push[1]}`);
      assert.ok(Math.hypot(...thrown) < 0.03 * METRE * 2);
      if (!isStood(train)) continue;
      assert.deepEqual(
        [push[1], ...thrown, knock].map((felt) => Math.abs(felt)),
        [0, 0, 0, 0],
      );
    }
  });

  it('is the worse the older the train', () => {
    const most = new Map<string, number>();
    for (const [service, , epochMs] of seen(isGoing)) {
      const { thrown } = swayOf(service, sideOf, first, epochMs);
      const { kind } = service.look;
      most.set(kind, Math.max(most.get(kind) ?? 0, Math.hypot(...thrown)));
    }
    const [old, office] = [most.get('old'), most.get('office')];
    if (old !== undefined && office !== undefined) assert.ok(old > 2 * office);
  });

  it('throws nobody off their feet on the straight', () => {
    assert.equal(thrownBy(0.05), 0);
    assert.ok(thrownBy(-0.28) > 0.5);
  });

  it('tells stretches that follow one another as it goes', () => {
    const [service, , epochMs] = firstOf(seen(isGoing));
    const at = (ms: number): number =>
      swayOf(
        service,
        sideOf,
        { line: service.line.number, train: 0, carriage: 0 },
        epochMs + ms,
      ).nthStretch;
    assert.ok(Math.abs(at(1500) - at(0)) <= 1);
  });
});
