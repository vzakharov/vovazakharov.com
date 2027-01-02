import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Sides } from '@/cube/shared/lib/sides';
import { themeOf } from '@/cube/entities/theme';
import {
  type Facet,
  type Setting,
  squareWalls,
  type Vec3,
} from '@/cube/entities/world';

import {
  boundsOf,
  clearZones,
  column,
  INSIDE,
  isClear,
  overlap,
  within,
} from '../../place';
import { equipped } from './cabinets';
import { findIn } from './find';
import { furnish, furnished, MOST_QUADS } from './furnish';
import { penIn } from './pen';

const ARCADE = 10;
const OFFICE = 7;

const SHUT: Sides = [true, true, true, true];
const OPEN: Sides = [false, false, false, false];

const shut = (n: number, grain: number): Setting => ({
  room: { n, x: 3n, y: 5n },
  ...squareWalls(SHUT),
  doors: OPEN,
  hole: null,
  grain,
  isRestroom: false,
});

const GRAINS = Array.from({ length: 400 }, (_, i) => 7919 * i + 3);

const inRoom = (n: number, grain: number) =>
  equipped(shut(n, grain), themeOf(n));

const edge = (from: Vec3, to: Vec3): number =>
  Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);

const shapeOf = ({ corners: [a, b, , d] }: Facet): number =>
  edge(a, b) / edge(a, d);

const near = (is: number, want: number): void => {
  assert.ok(
    Math.abs(is - want) < want * 0.03,
    `${String(is)} for ${String(want)}`,
  );
};

describe('the cabinets of an arcade', () => {
  const rooms = GRAINS.slice(0, 60).map((grain) => inRoom(ARCADE, grain));

  it('stand several to a room', () => {
    const held = rooms.reduce((sum, { cabinets }) => sum + cabinets.length, 0);
    assert.ok(held / rooms.length > 2.5, String(held / rooms.length));
  });

  it('keep within a room’s share of quads', () => {
    for (const { quads } of rooms) assert.ok(quads.length <= MOST_QUADS.room);
  });

  it('show their games on a glass four by three under a marquee four by one', () => {
    for (const { glass, marquee } of rooms.flatMap(
      ({ cabinets }) => cabinets,
    )) {
      near(shapeOf(glass), 4 / 3);
      near(shapeOf(marquee), 4);
    }
  });

  it('are numbered in their room', () => {
    for (const { cabinets } of rooms) {
      assert.deepEqual(
        cabinets.map(({ ordinal }) => ordinal),
        cabinets.map((_, i) => i),
      );
    }
  });
});

describe('the cabinets of an arcade’s room with no walls', () => {
  const rooms = GRAINS.slice(0, 60).map((grain) =>
    equipped({ ...shut(ARCADE, grain), ...squareWalls(OPEN) }, themeOf(ARCADE)),
  );

  it('stand in the middle of its floor', () => {
    const held = rooms.reduce((sum, { cabinets }) => sum + cabinets.length, 0);
    assert.ok(held / rooms.length > 2, String(held / rooms.length));
  });

  it('leave its very middle, where bodies arrive, clear', () => {
    const body = column(0.45, 0.45, 0.55, 0.55);
    for (const { quads } of rooms) {
      for (const quad of quads) assert.ok(!overlap(boundsOf([quad]), body));
    }
  });
});

describe('a stray cabinet', () => {
  const settings = GRAINS.map((grain) => shut(OFFICE, grain));
  const { decor } = themeOf(OFFICE);
  const found = settings
    .map((setting) => ({ setting, ...equipped(setting, themeOf(OFFICE)) }))
    .filter(({ cabinets }) => cabinets.length > 0);

  it('stands by itself in a few rooms of a floor with no others', () => {
    assert.ok(found.length > 0 && found.length < GRAINS.length / 20);
    for (const { cabinets } of found) assert.equal(cabinets.length, 1);
  });

  it('moves nothing that stood there without it', () => {
    for (const { setting, quads } of found) {
      const before = furnish(setting, decor);
      assert.deepEqual(quads.slice(0, before.length), before);
    }
  });

  it('is clear of the room’s things, its ways and what lies for the taking', () => {
    for (const { setting, quads } of found) {
      const before = furnish(setting, decor);
      const own = quads.slice(before.length);
      const bounds = boundsOf(own);
      assert.ok(within(bounds, INSIDE));
      assert.ok(
        own.every((quad) => isClear(boundsOf([quad]), clearZones(setting))),
      );
      for (const thing of furnished(setting, decor)) {
        assert.ok(!overlap(bounds, boundsOf(thing)));
      }
      const find = findIn(setting, decor);
      for (const lying of [find, penIn(setting, find, themeOf(OFFICE))]) {
        if (lying === null) continue;
        const [x, , z] = lying.at;
        assert.ok(!overlap(bounds, column(x, z, x, z)));
      }
    }
  });

  it('is never in a restroom', () => {
    for (const { setting } of found) {
      const { cabinets } = equipped(
        { ...setting, isRestroom: true },
        themeOf(OFFICE),
      );
      assert.deepEqual(cabinets, []);
    }
  });

  it('is never in the front hall', () => {
    for (const grain of GRAINS) {
      assert.deepEqual(inRoom(1, grain).cabinets, []);
    }
  });
});

describe('a room thing by thing', () => {
  it('is all there is in it, in the same order, a stray cabinet last', () => {
    for (const grain of GRAINS) {
      const { quads, things, cabinets } = inRoom(OFFICE, grain);
      assert.deepEqual(
        things.flatMap((stood) => stood.quads),
        quads,
      );
      if (cabinets.length > 0) {
        assert.match(things.at(-1)?.thing ?? '', /cabinet$/);
      }
    }
  });
});
