import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { type Room, roomKey } from '../../room';
import { eastKind, planted, roomBeyond } from '../../wall';
import { firstOf, roomBefore, route, sidesBetween } from './route';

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
