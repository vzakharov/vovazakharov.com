import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cross3, dot3 } from '@/gpu/shared/view';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';

import { BED, type Convex, type Footing, mazeBuilt } from '../../footing';
import { maze } from '../../maze';
import { METRO_FLOOR } from '../../metro';
import {
  cellsFrom,
  minus,
  type Quad,
  type Room,
  roomKey,
  STEPS,
} from '../../room';
import {
  doorSides,
  halfAt,
  opens,
  planted,
  turnedCorner,
  wallsAround,
} from '../../wall';
import { bulbAt, bulbQuads, bulbsIn, mouthsIn } from './bulb';
import { ground } from './ground';
import { tracks } from './track';

const walls = mazeBuilt(maze(planted));

/** The rooms about a station of two lines, and along a tunnel with service doors. */
const rooms: Room[] = [
  { x: 262_340n, y: 262_180n },
  { x: 264_300n, y: 261_200n },
].flatMap((corner) =>
  cellsFrom(corner, 72).map((cell) => ({ n: METRO_FLOOR, ...cell })),
);
const footed = rooms
  .map((room) => ({ room, footing: walls.footingOf(room) }))
  .filter(({ footing }) => footing.sunk.length > 0);

const heightsOf = ({ corners }: Quad): number[] => corners.map(([, y]) => y);

/** Twice the area of a quad, as far as it faces its normal. */
const facing = ({ corners: [a, b, c, d], normal }: Quad): number =>
  dot3(cross3(minus(c, a), minus(d, b)), normal);

/** Two opposite corners' worth of a quad out of the plane its normal is of. */
const warped = ({ corners: [a, b, c, d], normal }: Quad): number =>
  Math.max(
    ...[b, c, d].map((corner) => Math.abs(dot3(minus(corner, a), normal))),
  );

/** How much floor there is among `quads`. */
function floorOf(quads: readonly Quad[]): number {
  let area = 0;
  for (const quad of quads)
    if (quad.surface === 'floor') area += facing(quad) / 2;
  return area;
}

type Footed = { room: Room; footing: Footing };

const madeOf = ({ room, footing }: Footed): Quad[] => [
  ...ground(footing, null, room),
  ...footing.laid.flatMap((span) => tracks(span, room, true)),
  ...bulbsIn(walls, footing, room).flatMap((bulb) => bulbQuads(bulb, true)),
];

describe('what a track’s rooms are built with', () => {
  it('is flat quads that face the way they say', () => {
    for (const one of footed) {
      for (const quad of madeOf(one)) {
        assert.ok(facing(quad) > 0, roomKey(one.room));
        assert.ok(warped(quad) < 1e-9, roomKey(one.room));
      }
    }
  });

  it('floors the whole of a room, but for a hole in it', () => {
    const hole: Convex = [
      { u: 0.2, v: 0.2 },
      { u: 0.3, v: 0.2 },
      { u: 0.3, v: 0.3 },
      { u: 0.2, v: 0.3 },
    ];
    for (const { room, footing } of footed) {
      const whole = floorOf(ground(footing, null, room));
      assert.ok(Math.abs(whole - 1) < 1e-6, `${roomKey(room)}: ${whole}`);
      const holed = floorOf(ground(footing, hole, room));
      assert.ok(Math.abs(holed - 0.99) < 1e-6, `${roomKey(room)}: ${holed}`);
    }
  });

  it('keeps the tracks down in their bed, each length in one room', () => {
    const seen = new Set<string>();
    for (const { room, footing } of footed) {
      for (const span of footing.laid) {
        const key = [...span.from.at, ...span.to.at].join(' ');
        assert.ok(!seen.has(key));
        seen.add(key);
        for (const quad of tracks(span, room, true)) {
          const heights = heightsOf(quad);
          assert.ok(Math.min(...heights) >= BED);
          assert.ok(Math.max(...heights) < 0);
        }
      }
    }
    assert.ok(seen.size > 40);
  });

  it('draws fewer quads of a track from afar', () => {
    const one = footed.find(({ footing }) => footing.laid.length > 0);
    assert.ok(one);
    const [span] = one.footing.laid;
    assert.ok(span);
    const [near, far] = [true, false].map(
      (isNear) => tracks(span, one.room, isNear).length,
    );
    assert.ok(near !== undefined && far !== undefined && far < near);
  });
});

describe('a tunnel’s lights', () => {
  it('has a bulb over every door, and the rest in the middle of what there is of a wall', () => {
    let [doors, bare, halved] = [0, 0, 0];
    for (const { room, footing } of footed) {
      const hasDoor = doorSides(walls, room);
      const bulbs = bulbsIn(walls, footing, room);
      for (const bulb of bulbs) {
        const { side, along } = bulb;
        assert.ok(!opens(walls, room, STEPS[side]) || hasDoor[side]);
        if (hasDoor[side]) doors += 1;
        else {
          bare += 1;
          const wall = wallsAround(room)[side];
          const cuts = new Set(
            walls.slants.cutsOf(room).map(({ corner }) => corner),
          );
          for (const corner of [side, turnedCorner(side, 3)]) {
            const half = halfAt(side, corner);
            // Half a wall has its bulb in its middle, clear of the other half.
            if (along !== 0.5 && half === (along > 0.5 ? 0 : 1)) continue;
            assert.ok(walls.slants.stands(wall, half), roomKey(room));
            assert.ok(!cuts.has(corner), roomKey(room));
          }
          if (along !== 0.5) halved += 1;
        }
        const at = bulbAt(bulb);
        assert.ok(at[1] < CEILING_HEIGHT);
        assert.ok(at[0] > 0 && at[0] < 1 && at[2] > 0 && at[2] < 1);
      }
      if (footing.raised.length === 0) {
        const over = bulbs.filter(({ side }) => hasDoor[side]).length;
        assert.equal(over, hasDoor.filter(Boolean).length);
      } else assert.equal(bulbs.length, 0, 'a station has lamps of its own');
    }
    assert.ok(doors > 0 && bare > halved && halved > 0);
  });

  it('is lit by the stations at its ends', () => {
    const mouths = footed.flatMap(({ footing }) => mouthsIn(footing));
    assert.ok(mouths.length > 0);
  });
});
