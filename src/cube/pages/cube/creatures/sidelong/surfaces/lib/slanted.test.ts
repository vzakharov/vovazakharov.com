import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { sidesBy } from '@/cube/shared/lib/sides';
import {
  beforeSlant,
  type Corner,
  CORNERS,
  type Setting,
  turnedCorner,
  WALL_HALF,
} from '@/cube/entities/world';
import { slantedWalls } from '@/cube/entities/world/index.test-only';
import { SLANT_LONG } from '@/cube/features/decor';

import { baredIn } from './bared';
import { crossing, type FacePlace } from './crossing';
import {
  ACROSS_CORNERS,
  ALONG_SIDES,
  heightOver,
  placeUnder,
  PLANES,
} from './faces';
import { type Perch, pointOf } from './strip';
import { trackOver } from './track';

/** An empty room shut on two sides, with a slanted wall across the corner between them, that being `corner`. */
const cutAcross = (corner: Corner): Setting => {
  const beside = turnedCorner(corner, 1);
  const closed = sidesBy((side) => side === corner || side === beside);
  return {
    room: { n: 4, x: 3n, y: 5n },
    ...slantedWalls(closed, corner),
    doors: [false, false, false, false],
    hole: null,
    grain: 0,
    plenty: 1,
    isRestroom: false,
    isByTrack: false,
    dress: 4,
  };
};

const wallAcross = (corner: number) => ACROSS_CORNERS[corner] ?? 'south-east';
const wallAlong = (side: number) => ALONG_SIDES[side % 4] ?? 'east';

const perch = ({ face, at }: FacePlace): Perch => ({
  face,
  stands: { ...at, yaw: 0 },
});

describe('the faces of a room with a slanted wall', () => {
  it('has that wall, and of the two it runs between the halves before it', () => {
    for (const corner of CORNERS) {
      const bared = baredIn(cutAcross(corner));
      const [last, next] = [wallAlong(corner), wallAlong(corner + 1)];
      assert.deepEqual(
        new Set(bared.walls),
        new Set([last, next, wallAcross(corner)]),
      );
      // Facing either, one has the corner to the right of the first and to the left of the other.
      assert.ok(bared.has(last, { u: 0.25, v: 0.2 }));
      assert.ok(!bared.has(last, { u: 0.75, v: 0.2 }));
      assert.ok(!bared.has(next, { u: 0.25, v: 0.2 }));
      assert.ok(bared.has(next, { u: 0.75, v: 0.2 }));
      assert.equal(bared.on(wallAlong(corner + 2)), null);
    }
  });

  it('looks from the slanted wall into the room, straight off its near side', () => {
    for (const corner of CORNERS) {
      const plane = PLANES[wallAcross(corner)];
      assert.ok(
        Math.abs(
          heightOver(plane, [0.5, 0.1, 0.5]) - (Math.SQRT1_2 / 2 - WALL_HALF),
        ) < 1e-9,
      );
      const { u } = placeUnder(plane, [0.5, 0.1, 0.5]);
      assert.ok(Math.abs(u - SLANT_LONG / 2) < 1e-9);
    }
  });

  it('is got about before the slanted wall and on it, never past it', () => {
    for (const corner of CORNERS) {
      const bared = baredIn(cutAcross(corner));
      const [last, next] = [wallAlong(corner), wallAlong(corner + 1)];
      const slanted = wallAcross(corner);
      const v = CEILING_HEIGHT / 2;
      const places: FacePlace[] = [
        { face: last, at: { u: 0.2, v } },
        { face: next, at: { u: 0.8, v } },
        { face: slanted, at: { u: SLANT_LONG / 2, v } },
        { face: 'floor', at: { u: 0.5, v: 0.5 } },
        { face: 'ceiling', at: { u: 0.5, v: 0.5 } },
      ];
      for (const from of places) {
        for (const to of places) {
          if (from === to) continue;
          const way = crossing(bared, from, to, 0.075);
          assert.ok(way.every(({ face, at }) => bared.has(face, at)));
          const track = trackOver(bared, perch(from), perch(to));
          for (let gone = 0; gone <= track.footage; gone += 0.01) {
            const [u, , south] = pointOf(track.strip, track.at(gone));
            assert.ok(
              beforeSlant({ u, v: south }, corner) > WALL_HALF - 1e-6,
              `${from.face} to ${to.face} at ${gone.toFixed(2)}`,
            );
          }
        }
      }
    }
  });
});
