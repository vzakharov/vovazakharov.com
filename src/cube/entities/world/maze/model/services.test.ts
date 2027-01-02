import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { crossingAt, lengthBetween, middleOfSpan } from '../../line';
import { METRO_FLOOR } from '../../metro';
import { cellsFrom, type Room } from '../../room';
import type { Service } from '../../train';
import { maze, type RolledMaze } from './maze';

const ROLLED = maze({ seed: '20261114', maze: 7 });

function laid({ layingLine }: RolledMaze, number: number): Service {
  const laying = layingLine(number);
  for (;;) {
    const { done, value } = laying.next();
    if (done !== true) continue;
    assert.ok(value !== null);
    return value;
  }
}

/** A few squares' first rooms with a stretch of track by them. */
const BY_TRACK: readonly Room[] = cellsFrom({ x: 16_384n, y: 16_384n }, 16)
  .map(({ x, y }) => ({ n: METRO_FLOOR, x: x * 16n, y: y * 16n }))
  .filter((room) => ROLLED.spansBy(room).length > 0)
  .slice(0, 8);

describe("the metro's trains", () => {
  it('run on the very track that is by a room', () => {
    assert.ok(BY_TRACK.length > 3);
    const services = new Map<number, Service>();
    for (const room of BY_TRACK) {
      const numbers = ROLLED.linesBy(room);
      for (const number of numbers) {
        if (!services.has(number)) services.set(number, laid(ROLLED, number));
      }
      for (const span of ROLLED.spansBy(room)) {
        const middle = middleOfSpan(span);
        const isOnOne = numbers.some((number) => {
          const run = services.get(number)?.line;
          if (run === undefined) return false;
          const near = run.alongs.findIndex(
            (_, nth) =>
              lengthBetween([run.xs[nth] ?? 0, run.ys[nth] ?? 0], middle) < 0.6,
          );
          if (near === -1) return false;
          const from = (run.alongs[near] ?? 0) - 1;
          return [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].some(
            (on) => lengthBetween(crossingAt(run, from + on).at, middle) < 0.15,
          );
        });
        assert.ok(isOnOne, `${middle.join(', ')} by ${numbers.join(', ')}`);
      }
    }
  });

  it('are on no other floor', () => {
    const [room] = BY_TRACK;
    assert.ok(room !== undefined);
    assert.deepEqual(ROLLED.linesBy({ ...room, n: METRO_FLOOR - 1 }), []);
  });
});
