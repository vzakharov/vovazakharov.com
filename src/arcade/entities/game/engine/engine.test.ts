import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chanceAt } from '@/arcade/shared/chance';

import { DESIGNS } from './designs.test-kit';
import {
  begin,
  bodiesSeen,
  copyWorld,
  gameOf,
  STICKS,
  TELL_NOBODY,
  tick,
  type World,
} from './index';

const bytesOf = ({ buffer }: World): string =>
  Buffer.from(buffer).toString('base64');

/** Plays `ticks` ticks of `world` by a hand that `seed` moves. */
function fumble(
  game: ReturnType<typeof gameOf>,
  world: World,
  ticks: number,
  seed: number,
): void {
  let throws = 0;
  const chance = (): number => {
    throws += 1;
    return chanceAt(seed, throws);
  };
  let held = 0;
  for (let n = 0; n < ticks; n += 1) {
    if (n % 8 === 0) {
      held =
        (STICKS[Math.floor(chance() * STICKS.length)] ?? 0) |
        (chance() < 0.3 ? 16 : 0);
    }
    tick(game, world, held, TELL_NOBODY);
  }
}

for (const [name, design] of Object.entries(DESIGNS)) {
  describe(name, () => {
    const game = gameOf(design);

    it('the same seed and hand play the same game to the byte', () => {
      const [one, other] = [begin(game, 7), begin(game, 7)];
      fumble(game, one, 600, 3);
      fumble(game, other, 600, 3);
      assert.equal(bytesOf(one), bytesOf(other));
      assert.notEqual(bytesOf(one), bytesOf(begin(game, 7)));
    });

    it('a copy plays on as the world it was copied from', () => {
      const world = begin(game, 11);
      fumble(game, world, 200, 5);
      const copy = begin(game, 99);
      copyWorld(world, copy);
      fumble(game, world, 200, 6);
      fumble(game, copy, 200, 6);
      assert.equal(bytesOf(world), bytesOf(copy));
    });

    it('nothing leaves the board', () => {
      const world = begin(game, 21);
      for (let n = 0; n < 60; n += 1) {
        fumble(game, world, 10, n);
        for (const { x, y } of bodiesSeen(world)) {
          assert.ok(x >= 0 && x <= game.wide, `x ${String(x)}`);
          assert.ok(y >= 0 && y <= game.tall, `y ${String(y)}`);
        }
      }
    });
  });
}
