import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DESIGNS } from '../design/index.test-only';
import { begin, bodiesSeen, copyWorld, gameOf, type World } from '.';
import { fumble } from './play/index.test-only';

const bytesOf = ({ buffer }: World): string =>
  Buffer.from(buffer).toString('base64');

/** Everything in `world` and where it is. */
const liesIn = (world: World): string =>
  JSON.stringify([[...world.tiles], bodiesSeen(world)]);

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

    it('lies the same for whoever plays it, and otherwise in another game, round or room behind a door', () => {
      const own = liesIn(begin(game, 7));
      assert.equal(liesIn(begin(game, 8)), own);
      const other = gameOf({ ...design, seed: design.seed + 1 });
      const [again, beyond] = [begin(game, 7, 2), begin(game, 7, 1, null, 1)];
      for (const world of [begin(other, 7), again, beyond]) {
        assert.notEqual(liesIn(world), own);
      }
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
