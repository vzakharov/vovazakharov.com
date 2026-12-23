import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mazeDoored } from './doorway';
import { placed } from './frame';
import { holesOf, under } from './hole';
import { maze } from './maze';
import { plateFacets, plateOf } from './number-plate';
import { planted } from './planted';
import { roomKey } from './room';

const walls = mazeDoored(maze(planted.seed));

describe('plateOf', () => {
  it('hangs above the poster in a landing room, and over the heads in one with no wall', async () => {
    const over = { n: 4, x: 0n, y: 0n };
    const rooms = Array.from({ length: 64 }, (_, i) => ({
      ...over,
      x: BigInt(i % 8),
      y: BigInt(Math.floor(i / 8)),
    }));
    const below = rooms.flatMap(({ x, y }) =>
      [0n, 1n].flatMap((dx) =>
        [0n, 1n].map((dy) => ({ n: 5, x: 2n * x + dx, y: 2n * y + dy })),
      ),
    );
    const holeOf = await holesOf(planted, [...rooms, ...below]);
    const landings = new Set(
      rooms.flatMap((room) => {
        const quarter = holeOf(room);
        return quarter === null ? [] : [roomKey(under(room, quarter))];
      }),
    );
    assert.ok(landings.size > 0);
    for (const room of below) {
      const { mount, shape } = plateOf(walls, room, holeOf);
      const isHigh = mount.onPost || landings.has(roomKey(room));
      assert.equal(shape.hungAt > 0.42, isHigh, roomKey(room));
    }
  });

  it('faces one way off a wall and both ways off the ceiling', async () => {
    const pose = { n: 4, x: 0n, y: 0n, u: 0.5, v: 0.5, eyeAbove: 0.3 };
    const rooms = Array.from({ length: 64 }, (_, i) => ({
      n: 4,
      x: BigInt(i % 8),
      y: BigInt(Math.floor(i / 8)),
    }));
    const overs = rooms.map(({ x, y }) => ({ n: 3, x: x / 2n, y: y / 2n }));
    const holeOf = await holesOf(planted, [...rooms, ...overs]);
    for (const room of rooms) {
      const plate = plateOf(walls, room, holeOf);
      assert.equal(
        plateFacets(plate, placed(pose, room)).length,
        plate.mount.onPost ? 2 : 1,
      );
    }
  });
});
