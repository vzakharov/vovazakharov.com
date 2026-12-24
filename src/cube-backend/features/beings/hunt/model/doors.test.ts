import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { roomAt, roomBeyond, roomKey } from '@/cube/entities/world';

import { distance, doorsAt, firstOf, roomBefore, route } from '../../course';
import {
  avengerAt,
  fidgeted,
  NOW,
  senses,
  staged,
  standsIn,
  ticked,
} from './beings.test-kit';

const { rolled, walls } = senses;

/** The first shut door on a long walk over the shower floor. */
function aDoor() {
  const { steps } = firstOf(
    route(rolled, 13, { x: 700n, y: 900n }, { x: 760n, y: 950n }),
    200,
  );
  const door = steps.find(({ hasLeaf }) => hasLeaf);
  assert.ok(door !== undefined);
  return door;
}

describe('an avenger at a door', () => {
  const door = aDoor();
  const quarry = standsIn(roomBeyond(door));
  const pushed = { room: roomKey(door), ...pick(door, 'isEast', 'toward') };

  it('has it open before it goes through, and lunges only once it is in', () => {
    const stage = staged([avengerAt(standsIn(roomBefore(door)), quarry)]);
    const opened = new Set<number>();
    const lunged = new Set<string>();
    const inside = new Array<number>();
    let last = NOW;
    fidgeted(stage, quarry, NOW, NOW + 60_000, () => {
      const { pose, being } = stage.shown.get('one') ?? {};
      if (pose === undefined || being === undefined) return false;
      last += 100;
      if (pose.room === quarry.room) inside.push(last);
      for (const { room, isEast, toward, opens } of being.doors ?? []) {
        assert.deepEqual({ room, isEast, toward }, pushed);
        opened.add(opens);
      }
      if (being.state === 'lunging') lunged.add(pose.room);
      return stage.deaths.length > 0;
    });
    assert.equal(stage.deaths.length, 1);
    assert.deepEqual([...lunged], [quarry.room]);
    const [opens] = opened;
    const [entered] = inside;
    assert.ok(opens !== undefined && entered !== undefined);
    assert.ok(opens < entered, 'the leaf goes first');
    assert.ok(entered - opens < 700, 'and not long before');
  });

  it('comes out of a portal by a door that swings as it does', () => {
    const course = {
      ...pick(quarry, 'room'),
      starts: NOW,
      yaw: 0,
      faces: null,
      marks: [
        door.isEast
          ? { t: 0, east: door.toward === 1 ? 1e-6 : 1 - 1e-6, south: 0.5 }
          : { t: 0, east: 0.5, south: door.toward === 1 ? 1e-6 : 1 - 1e-6 },
        { t: 2, east: 0.5, south: 0.5 },
      ].map((mark) => ({ ...mark, up: 0, scale: 1 })),
    };
    const plan = { course, next: { do: 'look' as const } };
    const [told, ...rest] = doorsAt(plan, walls, NOW + 50);
    assert.deepEqual(rest, []);
    assert.equal(told?.opens, NOW);
    assert.equal(told.room, roomKey(door));
    assert.equal(told.toward, door.toward);
    assert.deepEqual(doorsAt(plan, walls, NOW + 1500), []);
  });

  it('comes out by the portal nearest a player who may hear it, so long as nobody sees that', () => {
    const listener = standsIn({ n: 20, x: 300_000n, y: 200_000n });
    const from = standsIn({ n: 20, x: 9000n, y: 400_000n });
    const stage = staged([avengerAt(from, listener)], undefined, () => false);
    const isBy = () => {
      const pose = stage.shown.get('one')?.pose;
      return pose !== undefined && distance(pose, listener) < 1;
    };
    ticked(stage, NOW, NOW + 3 * 3_600_000, isBy);
    assert.ok(isBy(), 'never came');
  });

  it('names its prey by the body others see, and only on the prey’s floor', () => {
    const near = staged([avengerAt(standsIn(roomBefore(door)), quarry)]);
    near.beings.tick(NOW);
    const { pose, being } = near.shown.get('one') ?? {};
    assert.ok(pose !== undefined && being !== undefined);
    assert.ok(distance(pose, quarry) < Infinity);
    assert.equal(being.prey, 'body of who');
    const { x, y } = roomAt(quarry.room);
    const below = standsIn({ n: 14, x, y });
    const far = staged([avengerAt(quarry, below)]);
    far.beings.tick(NOW);
    assert.equal(far.shown.get('one')?.being.prey, undefined);
  });
});
