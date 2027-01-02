import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bulbQuads, type Room, roomAt } from '@/cube/entities/world';
import { cellsFrom, METRO_FLOOR } from '@/cube/entities/world/index.test-only';
import { plantedTraits, plantedWalls } from '@/cube/features/player';

import { bulbsNear } from './bulbs-near';

const ACROSS = 40;

describe('the bulbs about an eye in a tunnel', () => {
  const eye = roomAt(`${String(METRO_FLOOR)}/264347/261274`);
  const half = BigInt(ACROSS / 2);
  const corner = { x: eye.x - half, y: eye.y - half };
  const rooms = cellsFrom(corner, ACROSS).map(
    (cell): Room => ({ n: METRO_FLOOR, ...cell }),
  );
  const near = bulbsNear(eye, rooms, plantedWalls, plantedTraits);

  const burning = near.bulbs.filter(({ light }) => light[3] > 0);

  it('light it and are drawn, those that have gone out for good among them', () => {
    const glass = near.quads.filter(({ surface }) => surface === 'glass');
    const paints = new Set(glass.map(({ paint }) => paint));
    assert.equal(paints.size, 2);
    const eachOf = bulbQuads({ room: eye, side: 0, along: 0.5 }, true).filter(
      ({ surface }) => surface === 'glass',
    ).length;
    assert.ok(burning.length > 4 && burning.length * eachOf < glass.length);
  });

  it('falter each by a word of its own', () => {
    const words = new Set(burning.map(({ word }) => word));
    assert.equal(words.size, burning.length);
  });

  it('are none where no track is', () => {
    const maze = rooms.filter(
      (room) => plantedWalls.footingOf(room).sunk.length === 0,
    );
    const none = bulbsNear(eye, maze, plantedWalls, plantedTraits);
    assert.deepEqual([none.bulbs, none.quads], [[], []]);
  });
});
