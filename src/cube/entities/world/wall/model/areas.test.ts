import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { cellsFrom, type Room, roomKey } from '../../room';
import { mazeDoored } from './doorway';
import { planted } from './planted';
import { seenFrom } from './rooms';
import { meets, type Point, standing } from './standing.test-kit';
import { drawsFrom } from './walls.test-kit';

const walls = mazeDoored(maze(planted));

const REACH = 7;

describe('sight past slanted walls', () => {
  const rooms = cellsFrom({ x: 40_000n, y: 1234n }, 40)
    .map((cell): Room => ({ n: 20, ...cell }))
    .filter((room) => walls.slants.cutsOf(room).length > 0);

  it('reaches every room a ray does from anywhere in a room', () => {
    const random = drawsFrom(1);
    for (const eye of rooms) {
      const stretches = standing(walls, eye, REACH);
      const seen = new Set(
        seenFrom(eye, REACH, walls).map((room) => roomKey(room)),
      );
      for (let ray = 0; ray < 60; ray += 1) {
        const from: Point = [random(), random()];
        const angle = 2 * Math.PI * random();
        const along: Point = [Math.cos(angle), Math.sin(angle)];
        const far = Math.min(
          REACH - 1,
          ...stretches.map((stretch) => meets(from, along, stretch)),
        );
        for (let on = 0; on < far - 0.01; on += 0.01) {
          const room = {
            ...eye,
            x: eye.x + BigInt(Math.floor(from[0] + along[0] * on)),
            y: eye.y + BigInt(Math.floor(from[1] + along[1] * on)),
          };
          assert.ok(
            seen.has(roomKey(room)),
            `${roomKey(eye)} → ${roomKey(room)}`,
          );
        }
      }
    }
  });
});
