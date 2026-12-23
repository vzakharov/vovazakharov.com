import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Location } from '@/cube/shared/backend-protocol';
import { BODY_RADIUS } from '@/cube/shared/lib/body';
import { shortTurn } from '@/cube/shared/lib/turn';
import {
  DOORWAY_CLEAR,
  type Facing,
  roomNamed,
  wallsAround,
} from '@/cube/entities/world';

import { distance, feetOf, PACE } from '../../course';
import { hunterAt, NOW, senses, staged, standsIn } from './beings.test-kit';

/** Milliseconds between two samples: a frame of the page. */
const FRAME = 25;

/** Room sides from a body's middle to `wall`'s solid parts, its doorway and its opening left out. */
function clearOf({ u, v }: Location, wall: Facing): number {
  const { n, x, y, isEast, toward } = wall;
  const along = isEast ? v : u;
  const across = isEast ? u : v;
  const off = toward === 1 ? 1 - across : across;
  const { walls } = senses;
  const isOpen = isEast
    ? walls.isOpenEast(n, x, y)
    : walls.isOpenSouth(n, x, y);
  const [from, to] = isOpen
    ? [0, 1]
    : walls.isDoor(wall)
      ? [DOORWAY_CLEAR.from, DOORWAY_CLEAR.to]
      : [1, 0];
  const inGap = Math.min(along - from, to - along);
  return inGap < 0 ? off : Math.hypot(off, inGap);
}

/** Every pose of a being lit in a room of floor `n`, a frame apart, for `seconds`. */
function* poses(n: number, seed: bigint, seconds: number): Generator<Location> {
  const across = 1n << BigInt(n - 1);
  const room = { n, x: (seed * 7919n) % across, y: (seed * 6271n) % across };
  const stage = staged();
  stage.beings.ignite({ room, beat: 0, feet: standsIn(room), by: 'who' }, NOW);
  for (let t = 0; t < 1000 * seconds; t += FRAME) {
    stage.beings.tick(NOW + t);
    const [one] = stage.shown.values();
    if (one === undefined) return;
    yield one.pose;
  }
}

describe('a being on its way', () => {
  for (const n of [2, 6, 13, 30]) {
    it(`keeps a body off the walls of floor ${n}, turns and moves like one`, () => {
      for (const seed of [3n, 5n]) {
        let was: Location | null = null;
        for (const pose of poses(n, seed, 100)) {
          const isAfoot = pose.scale === 1 && Math.abs(feetOf(pose)) < 1e-9;
          if (isAfoot) {
            for (const wall of wallsAround(roomNamed(pose.room))) {
              const clear = clearOf(pose, wall);
              assert.ok(
                clear >= BODY_RADIUS,
                `${clear} from a wall at ${pose.room} ${pose.u} ${pose.v}`,
              );
            }
          }
          // Through a portal or a hole it is elsewhere at once.
          const moved = was === null ? 0 : distance(was, pose);
          if (was !== null && moved < 0.5) {
            assert.ok(moved <= (PACE.lit * FRAME) / 1000 + 0.02, `${moved}`);
            const turned = Math.abs(shortTurn(pose.yaw - was.yaw));
            assert.ok(turned < 0.6, `${turned} rad in a frame, ${pose.room}`);
          }
          was = pose;
        }
      }
    });
  }

  it('is where the same being is after a restart', () => {
    const at = standsIn({ n: 13, x: 900n, y: 900n });
    const quarry = standsIn({ n: 13, x: 912n, y: 905n });
    const [one, other] = [0, 1].map(() => staged([hunterAt(at, quarry)]));
    assert.ok(one && other);
    for (let t = 0; t < 20_000; t += 100) one.beings.tick(NOW + t);
    // Asleep all the while, then woken from its row.
    other.beings.tick(NOW + 10_000);
    const again = staged(other.rows.values());
    again.beings.tick(NOW + 19_900);
    assert.deepEqual(again.shown.get('one'), one.shown.get('one'));
  });
});
