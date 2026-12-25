import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Location } from '@/cube/shared/backend-protocol';
import { type Room, roomKey } from '@/cube/entities/world';

import { firstOf, type Passing, route } from '../../course';
import {
  fidgeted,
  NOW,
  revenantAt,
  senses,
  type Stage,
  staged,
  standsIn,
  ticked,
  walked,
} from './beings.test-kit';

/** The room so many west and north of one that opens to the south, on whose way there it is the last. */
const at = (west: bigint, north: bigint): Room => ({
  n: 43,
  x: 2_794_732_375_417n - west,
  y: 3_749_840_204_665n - north,
});

/** Four rooms in a block, each open to the next, that somebody could buy, and the one way out of them. */
const DOOR = at(0n, 0n);
const HOME = [at(1n, 0n), DOOR, at(0n, 1n), at(1n, 1n)];
const BEFORE = at(0n, -1n);
const OWN = new Set(HOME.map((room) => roomKey(room)));

/** The steps from each of `rooms` to the next. */
const through = (rooms: readonly Room[]): Passing[] =>
  rooms.slice(1).flatMap((to, index) => {
    const from = rooms[index] ?? to;
    return firstOf(route(senses.rolled, from.n, from, to), 40).steps;
  });

const homely = (lives: Parameters<typeof staged>[0]): Stage => {
  const stage = staged(lives);
  for (const room of OWN) stage.owned.add(room);
  return stage;
};

const inside = ({ shown }: Stage): string[] =>
  [...shown.values()]
    .map(({ pose }) => pose.room)
    .filter((room) => OWN.has(room));

describe('rooms of their own', () => {
  it('are one row, bent into a block', () => {
    assert.deepEqual(
      through(HOME).length,
      HOME.length - 1,
      'each opens to the next',
    );
    assert.equal(through([DOOR, BEFORE]).length, 1);
  });

  it('are safe to walk about in, and no safer to leave', () => {
    const about = [...through(HOME), ...through([...HOME].toReversed())];
    for (const waits of [...HOME, BEFORE]) {
      let quarry: Location = standsIn(at(1n, 0n), 0.3, 0.3);
      const stage = homely([revenantAt(standsIn(waits, 0.7, 0.7), quarry)]);
      let now = NOW;
      for (let round = 0; round < 3; round += 1) {
        quarry = walked(stage, quarry, about, now, 30_000, () => {
          if (round > 0) assert.deepEqual(inside(stage), []);
        });
        now += 30_000;
      }
      assert.equal(stage.deaths.length, 0);
      walked(stage, quarry, through([at(1n, 0n), DOOR, BEFORE]), now, 60_000);
      assert.equal(stage.deaths.length, 1, 'once out');
    }
  });

  it('are kept out of while they are out, by one or several, whatever they do', () => {
    const far = at(0n, -9n);
    const there = through([BEFORE, far]);
    const back = through([far, BEFORE]);
    for (const many of [1, 5]) {
      const quarry = standsIn(BEFORE);
      const stage = homely(
        Array.from({ length: many }, (_, index) =>
          revenantAt(
            standsIn(at(BigInt(index) - 2n, -4n)),
            quarry,
            `being ${String(index)}`,
          ),
        ),
      );
      // A match burns all along, so that they are about for as long.
      stage.match.burns = NOW + 3_600_000;
      const out = walked(stage, quarry, there, NOW, 60_000, () => {
        assert.deepEqual(inside(stage), []);
      });
      walked(stage, out, back, NOW + 60_000, 60_000, () => {
        assert.deepEqual(inside(stage), []);
      });
    }
  });

  it('are no place to wander into, or to stay in, while nobody is to be had', () => {
    for (const waits of [...HOME, BEFORE]) {
      const stage = homely([revenantAt(standsIn(waits), standsIn(BEFORE))]);
      stage.beings.whereabouts('who', standsIn(BEFORE), NOW, true);
      ticked(stage, NOW, NOW + 60_000);
      for (let now = NOW + 60_000; now < NOW + 600_000; now += 500) {
        stage.beings.tick(now);
        assert.deepEqual(inside(stage), []);
      }
    }
  });

  it('shut a revenant out of what lies past them', () => {
    const past = standsIn(at(1n, 1n));
    const stage = staged([revenantAt(standsIn(at(0n, -3n)), past)]);
    stage.owned.add(roomKey(DOOR));
    fidgeted(stage, past, NOW, NOW + 60_000);
    assert.equal(stage.shown.get('one')?.pose.room, roomKey(BEFORE));
    assert.equal(stage.deaths.length, 0);
  });
});
