import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { crossingAt, lengthBetween, middleOfSpan } from '../../line';
import { METRO_FLOOR } from '../../metro';
import { cellsFrom, type Room } from '../../room';
import type { Service } from '../../train';
import { maze, mazeAfresh } from './maze';
import { squareHolding } from './told-walls';

const WORLD = { seed: '20261114', maze: 7 };
const ROLLED = maze(WORLD);

/** A few squares' first rooms with a stretch of track by them. */
const BY_TRACK: readonly Room[] = cellsFrom({ x: 16_384n, y: 16_384n }, 16)
  .map(({ x, y }) => ({ n: METRO_FLOOR, x: x * 16n, y: y * 16n }))
  .filter((room) => ROLLED.spansBy(room).length > 0)
  .slice(0, 8);

const numbersOf = (services: readonly Service[]): number[] =>
  services.map(({ line }) => line.number);

describe("the metro's trains", () => {
  it('run on the very track that is by a room', () => {
    assert.ok(BY_TRACK.length > 3);
    for (const room of BY_TRACK) {
      const { numbers } = ROLLED.servicesToTell(squareHolding(room), []);
      const services = ROLLED.servicesBy(room);
      assert.deepEqual(numbersOf(services), numbers);
      for (const span of ROLLED.spansBy(room)) {
        const middle = middleOfSpan(span);
        const isOnOne = services.some(({ line }) => {
          const near = line.alongs.findIndex(
            (_, nth) =>
              lengthBetween([line.xs[nth] ?? 0, line.ys[nth] ?? 0], middle) <
              0.6,
          );
          if (near === -1) return false;
          const from = (line.alongs[near] ?? 0) - 1;
          return [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].some(
            (on) =>
              lengthBetween(crossingAt(line, from + on).at, middle) < 0.15,
          );
        });
        assert.ok(isOnOne, `${middle.join(', ')} by ${numbers.join(', ')}`);
      }
    }
  });

  it('are laid a stretch at each asking, or told of whole by another copy of the maze', () => {
    const [room] = BY_TRACK;
    assert.ok(room !== undefined);
    const square = squareHolding(room);
    const [asked, told] = [mazeAfresh(WORLD), mazeAfresh(WORLD)];
    assert.equal(asked.servicesBy(room).length, 0);
    let asks = 1;
    while (!asked.isServed(square)) {
      asked.servicesBy(room);
      asks += 1;
    }
    assert.ok(asks > asked.servicesKnown().length);
    told.tellServices(square, asked.servicesToTell(square, []));
    assert.ok(told.isServed(square));
    assert.deepEqual(told.servicesBy(room), asked.servicesBy(room));
    const known = asked.servicesKnown();
    assert.deepEqual(asked.servicesToTell(square, known).services, []);
  });

  it('are on no other floor', () => {
    const [room] = BY_TRACK;
    assert.ok(room !== undefined);
    assert.deepEqual(ROLLED.servicesBy({ ...room, n: METRO_FLOOR - 1 }), []);
  });
});
