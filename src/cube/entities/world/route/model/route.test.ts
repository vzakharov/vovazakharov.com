import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze, type RolledMaze } from '../../maze';
import { METRO_FLOOR } from '../../metro';
import { type Room, roomKey } from '../../room';
import { eastKind, kindIn, planted, roomBeyond } from '../../wall';
import { roomBefore, sidesBetween } from './passing';
import { firstOf, roomsTo, route } from './route';

const rolled = maze(planted);

/** `count` pairs of rooms of floor `n`, under `apart` rooms from each other each way. */
const pairs = (n: number, apart: number, count: number): Array<[Room, Room]> =>
  Array.from({ length: count }, (_, at) => {
    const room = (1n << BigInt(n - 1)) - BigInt(apart);
    const place = (prime: bigint) => (BigInt(at + 1) * prime ** 8n) % room;
    const [x, y] = [place(7919n), place(6271n)];
    const [i, j] = [BigInt((at * 5) % apart), BigInt((at * 11) % apart)];
    return [
      { n, x, y },
      { n, x: x + i, y: y + j },
    ];
  });

describe('route', () => {
  it('leads room by room through walls that open, entering none twice', () => {
    for (const n of [6, 13, 40, 66]) {
      for (const [from, to] of pairs(n, 25, 20)) {
        let at = roomKey(from);
        const seen = new Set([at]);
        for (const step of route(rolled, n, from, to)) {
          assert.equal(roomKey(roomBefore(step)), at);
          if (step.isEast) {
            const kind = eastKind(rolled, n, step.x, step.y);
            assert.notEqual(kind, 'wall');
            assert.equal(kind === 'door', step.hasLeaf);
          }
          at = roomKey(roomBeyond(step));
          assert.ok(!seen.has(at), `${at} entered twice`);
          seen.add(at);
        }
        assert.equal(at, roomKey(to));
      }
    }
  });

  it("leads round the metro's tunnels, or through them, by what stands open", () => {
    const n = METRO_FLOOR;
    let crossed = 0;
    // A hundred rooms each way about a station where two lines meet.
    const [west, north] = [264_310n, 261_260n];
    for (let nth = 0n; nth < 40n; nth += 1n) {
      const roomOf = (prime: bigint): Room => ({
        n,
        x: west + ((nth * prime) % 97n),
        y: north + ((nth * prime * prime) % 89n),
      });
      const [from, to] = [roomOf(7919n), roomOf(6271n)];
      let at = roomKey(from);
      const steps = [...route(rolled, n, from, to)];
      for (const step of steps) {
        assert.equal(roomKey(roomBefore(step)), at);
        const kind = kindIn(rolled, step);
        assert.notEqual(kind, 'wall');
        assert.equal(kind === 'door', step.hasLeaf);
        at = roomKey(roomBeyond(step));
        if (rolled.groundOf(roomBeyond(step)) !== 'maze') crossed += 1;
      }
      assert.equal(at, roomKey(to));
      assert.equal(roomsTo(rolled, from, to, steps.length), steps.length);
      assert.equal(roomsTo(rolled, from, to, steps.length - 1), Infinity);
    }
    assert.ok(crossed > 0);
  });

  it('goes straight along a tunnel, whichever sides of a border its ends were on', () => {
    const at = (x: bigint, y: bigint): Room => ({ n: METRO_FLOOR, x, y });
    const [from, to] = [at(264_347n, 261_253n), at(264_347n, 261_263n)];
    assert.equal([...route(rolled, METRO_FLOOR, from, to)].length, 10);
    assert.equal(roomsTo(rolled, from, to, 64), 10);
  });

  it("looks for a walk of the metro's floor once, however often it is asked for", () => {
    let asked = 0;
    const counted: RolledMaze = {
      ...rolled,
      // What is kept of a maze is kept by its number: nothing is, of this one.
      number: 'counted',
      cutKind: (n, wall) => {
        asked += 1;
        return rolled.cutKind(n, wall);
      },
    };
    const at = (x: bigint, y: bigint): Room => ({ n: METRO_FLOOR, x, y });
    const [from, to] = [at(264_262n, 261_420n), at(264_293n, 261_420n)];
    const steps = [...route(counted, METRO_FLOOR, from, to)];
    const once = asked;
    assert.ok(once > 0);
    assert.deepEqual([...route(counted, METRO_FLOOR, from, to)], steps);
    assert.equal(roomsTo(counted, from, to, 200), steps.length);
    assert.equal(asked, once);
  });

  it('walks few rooms for every room of distance', () => {
    let [walked, straight] = [0, 0];
    for (const [from, to] of pairs(13, 40, 60)) {
      walked += [...route(rolled, 13, from, to)].length;
      straight += sidesBetween(from, to);
    }
    assert.ok(walked / straight < 5, `${walked / straight} rooms a room`);
  });

  it('begins a walk across the deepest floor without walking it', () => {
    const far = (1n << 65n) - 1n;
    const all = route(rolled, 66, { x: 0n, y: 0n }, { x: far, y: far });
    const { steps, whole } = firstOf(all, 60);
    assert.equal(steps.length, 60);
    assert.equal(whole, false);
  });
});
