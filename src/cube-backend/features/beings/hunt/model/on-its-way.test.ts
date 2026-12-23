import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Location } from '@/cube/shared/backend-protocol';
import { BODY_RADIUS } from '@/cube/shared/lib/body';
import { shortTurn } from '@/cube/shared/lib/turn';
import {
  DOORWAY_CLEAR,
  type Facing,
  roomAt,
  wallsAround,
} from '@/cube/entities/world';

import { distance, feetOf, PACE } from '../../course';
import {
  avengerAt,
  NOW,
  senses,
  type Shown,
  staged,
  standsIn,
} from './beings.test-kit';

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

/** The most room sides a second one shown so goes at. */
const paceOf = ({ being }: Shown): number =>
  being.state === 'lunging' ? PACE.lunging : PACE.lit;

/** A being lit in a room of floor `n` as it is shown, a frame apart, for `seconds`. */
function* shown(n: number, seed: bigint, seconds: number): Generator<Shown> {
  const across = 1n << BigInt(n - 1);
  const room = { n, x: (seed * 7919n) % across, y: (seed * 6271n) % across };
  const stage = staged();
  stage.beings.ignite({ room, beat: 0, feet: standsIn(room), by: 'who' }, NOW);
  for (let t = 0; t < 1000 * seconds; t += FRAME) {
    stage.beings.tick(NOW + t);
    const [one] = stage.shown.values();
    if (one === undefined) return;
    yield one;
  }
}

describe('a being on its way', () => {
  for (const n of [2, 6, 13, 30]) {
    it(`keeps a body off the walls of floor ${n}, turns and moves like one`, () => {
      for (const seed of [3n, 5n]) {
        let was: Shown | null = null;
        for (const one of shown(n, seed, 100)) {
          const { pose } = one;
          const isAfoot = pose.scale === 1 && Math.abs(feetOf(pose)) < 1e-9;
          if (isAfoot) {
            for (const wall of wallsAround(roomAt(pose.room))) {
              const clear = clearOf(pose, wall);
              assert.ok(
                clear >= BODY_RADIUS,
                `${clear} from a wall at ${pose.room} ${pose.u} ${pose.v}`,
              );
            }
          }
          // Through a portal or a hole it is elsewhere at once.
          const moved = was === null ? 0 : distance(was.pose, pose);
          if (was !== null && moved < 0.5) {
            const pace = Math.max(paceOf(was), paceOf(one));
            assert.ok(moved <= (pace * FRAME) / 1000 + 0.02, `${moved}`);
            const turned = Math.abs(shortTurn(pose.yaw - was.pose.yaw));
            assert.ok(turned < 0.6, `${turned} rad in a frame, ${pose.room}`);
          }
          was = one;
        }
      }
    });
  }

  it('is where the same being is after a restart', () => {
    const at = standsIn({ n: 13, x: 900n, y: 900n });
    const quarry = standsIn({ n: 13, x: 912n, y: 905n });
    const [one, other] = [0, 1].map(() => staged([avengerAt(at, quarry)]));
    assert.ok(one && other);
    for (let t = 0; t < 20_000; t += 100) one.beings.tick(NOW + t);
    // Asleep all the while, then woken from its row.
    other.beings.tick(NOW + 10_000);
    const again = staged(other.rows.values());
    again.beings.tick(NOW + 19_900);
    assert.deepEqual(again.shown.get('one'), one.shown.get('one'));
  });
});
