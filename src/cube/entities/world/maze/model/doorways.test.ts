import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  adjacency,
  type Kinded,
  nativeWallsOf,
  roomsOf,
  sideOf,
  treeDistance,
  wallsOf,
} from '../../doorways.test-kit';
import { isSameCell } from '../../room';
import { eastKind, southKind } from '../../wall';
import { DOORWAYS } from './doorways';
import { maze } from './maze';
import { type Arm, armKey, armLength, EDGES } from './maze-arms';
import {
  farRoom,
  isOneRegion,
  isSameMazeWall,
  mazeWallKey,
} from './maze-regions';

const SEEDS = ['1', '8675309', '42'];

const isDoorway = ({ kind }: Kinded) => kind === 'door' || kind === 'gap';

/** Every arm of floor `n`'s crosses. */
function armsOn(n: number): Arm[] {
  const out: Arm[] = [];
  const cells = sideOf(n) / 16;
  for (let level = 0; 2 ** (level + 1) <= cells; level += 1) {
    const blocks = cells / 2 ** (level + 1);
    for (let i = 0; i < blocks * blocks; i += 1) {
      const [x, y] = [BigInt(i % blocks), BigInt(Math.floor(i / blocks))];
      out.push(...EDGES.map((arm) => ({ n, level, x, y, arm })));
    }
  }
  return out;
}

describe('a doorway', () => {
  for (const seed of SEEDS) {
    for (let n = 3; n <= 8; n += 1) {
      it(`seed ${seed}, floor ${n}: saves a walk of the threshold or more`, () => {
        const rolled = maze({ seed, maze: 0 });
        const distance = treeDistance(
          adjacency(n, nativeWallsOf(rolled, n), ({ isOpen }) => isOpen),
        );
        const cut = wallsOf(rolled, n).filter((wall) => isDoorway(wall));
        assert.ok(n === 3 || cut.length > 0);
        for (const wall of cut) {
          const [a, b] = roomsOf(wall, sideOf(n));
          assert.ok(distance(a, b) >= DOORWAYS.threshold, mazeWallKey(wall));
        }
      });
    }
  }

  it('is a door about three times in four', () => {
    const counts = { door: 0, gap: 0 };
    for (const seed of SEEDS) {
      for (const n of [6, 7, 8]) {
        for (const { kind } of wallsOf(maze({ seed, maze: 0 }), n)) {
          if (kind === 'door' || kind === 'gap') counts[kind] += 1;
        }
      }
    }
    const share = counts.door / (counts.door + counts.gap);
    assert.ok(counts.gap > 0, 'no gaps at all');
    assert.ok(Math.abs(share - DOORWAYS.doorShare) < 0.05, `share ${share}`);
  });

  it('is on no floor too small to walk round in', () => {
    for (const seed of SEEDS) {
      for (const n of [1, 2]) {
        const walls = wallsOf(maze({ seed, maze: 0 }), n);
        assert.deepEqual(
          walls.filter((wall) => isDoorway(wall)),
          [],
        );
      }
    }
  });

  it('is not on the outer boundary, which has no wall to cut', () => {
    const rolled = maze({ seed: '1', maze: 0 });
    assert.throws(() => eastKind(rolled, 4, 7n, 3n));
    assert.throws(() => southKind(rolled, 4, 3n, 7n));
  });
});

describe('the doorways out of a region', () => {
  // What keeps a player inside: were every border to have one of its own, a
  // walk straight on would find a way through each.
  for (const seed of SEEDS) {
    for (const n of [6, 7, 8]) {
      it(`seed ${seed}, floor ${n}: are one to an arm, and none but those`, () => {
        const rolled = maze({ seed, maze: 0 });
        assert.ok(!isOneRegion(n));
        const placed = armsOn(n).flatMap((arm) => {
          const doorway = rolled.doorwayOf(arm);
          return doorway === null ? [] : [{ arm, ...doorway }];
        });
        const across = wallsOf(rolled, n).filter((wall) => {
          const [a, b] = [
            rolled.ownerOf(n, wall),
            rolled.ownerOf(n, farRoom(wall)),
          ];
          return isDoorway(wall) && !isSameCell(a, b);
        });
        assert.deepEqual(
          across.map((wall) => mazeWallKey(wall)).toSorted(),
          placed.map(({ wall }) => mazeWallKey(wall)).toSorted(),
        );
      });

      it(`seed ${seed}, floor ${n}: are missing only where no wall of an arm is far enough round`, () => {
        const rolled = maze({ seed, maze: 0 });
        const distance = treeDistance(
          adjacency(n, nativeWallsOf(rolled, n), ({ isOpen }) => isOpen),
        );
        for (const arm of armsOn(n)) {
          if (rolled.doorwayOf(arm) !== null) continue;
          for (let along = 0n; along < armLength(arm); along += 1n) {
            const gate = rolled.gateAt(arm, along);
            for (const wall of rolled.borderAt(arm, along)) {
              if (isSameMazeWall(gate, wall)) continue;
              const [a, b] = roomsOf(wall, sideOf(n));
              assert.ok(distance(a, b) < DOORWAYS.threshold, armKey(arm));
            }
          }
        }
      });
    }
  }
});

const PROBES = 24;

/** Rooms strewn over floor `n` by a multiplicative step, none in reach of another. */
function strewn(n: number): Array<[bigint, bigint]> {
  const last = (1n << BigInt(n - 1)) - 1n;
  return Array.from({ length: PROBES }, (_, i) => {
    const step = BigInt(i + 1) * 0x9e_37_79_b9_7f_4a_7c_15n;
    return [step % last, (step >> 7n) % last];
  });
}

describe('a deep floor', () => {
  for (const n of [40, 58, 66]) {
    it(`floor ${n}: is laid about a room nobody was near in no time`, () => {
      const rolled = maze({ seed: '20261114', maze: 0 });
      const ask = () =>
        strewn(n).map(([x, y]) => [
          eastKind(rolled, n, x, y),
          southKind(rolled, n, x, y),
        ]);
      let start = performance.now();
      const cold = ask();
      const coldMs = (performance.now() - start) / PROBES;
      start = performance.now();
      assert.deepEqual(ask(), cold);
      const warmMs = (performance.now() - start) / PROBES;
      assert.ok(coldMs < 250, `cold ${coldMs} ms a room`);
      assert.ok(warmMs < 1, `warm ${warmMs} ms a room`);
    });
  }
});
