import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Inked, strokesSchema } from '@/cube/shared/backend-protocol';
import { hex, luminance } from '@/cube/shared/lib/colour';
import {
  isCheapest,
  maze,
  planted,
  priceOf,
  restroomsFrom,
  roomKey,
} from '@/cube/entities/world';

import { pensFor, pensOf } from './pens';
import { pinPriceOf } from './price';
import { BROUGHT_TO, restroomOf } from './room';

const CUBONS = Array.from({ length: 200 }, (_, nth) => `run-${String(nth)}`);
const SHEET = { room: '20/3/3', beat: 5 };
const PEN: Inked = { kind: 'pencil', ink: 0x11_22_33 };

const lightOf = ({ ink }: Inked): number => luminance(hex(ink));

describe('the pens of a cubon', () => {
  it('are eight, each of another ink, the last of them dark and for lines', () => {
    for (const cubon of CUBONS) {
      const pens = pensOf(cubon);
      const strokes = pens.map((pen) => ({ ...pen, points: [1, 1] }));
      assert.deepEqual(strokesSchema.parse(strokes), strokes);
      assert.equal(new Set(pens.map(({ ink }) => ink)).size, 8);
      const last = pens.at(-1);
      assert.ok(last?.kind === 'ballpoint');
      assert.ok(lightOf(last) < 0.05);
    }
  });

  it('are no other cubon’s, and the same whenever they are asked for', () => {
    const sets = CUBONS.map((cubon) => JSON.stringify(pensOf(cubon)));
    assert.equal(new Set(sets).size, CUBONS.length);
    const [first = ''] = CUBONS;
    assert.equal(JSON.stringify(pensOf(first)), sets[0]);
  });

  it('are for its own sheet, which no other pen draws on', () => {
    assert.deepEqual(pensFor(SHEET, [PEN]), [PEN]);
    assert.deepEqual(pensFor({ ...SHEET, cubon: 'one' }, [PEN]), pensOf('one'));
  });
});

describe('the pinning of a cubon’s sheet', () => {
  it('is paid for wherever a drawing costs the least, and good nowhere else', () => {
    const gift = { ...SHEET, cubon: 'one' };
    for (let n = 1; n <= 30; n += 1) {
      assert.equal(pinPriceOf(SHEET, n), priceOf('drawing', n));
      assert.equal(pinPriceOf(gift, n), isCheapest(n) ? 0 : null);
    }
    assert.deepEqual([pinPriceOf(gift, 9), pinPriceOf(gift, 10)], [null, 0]);
  });
});

const free = () => false;

describe('the restroom of a cubon', () => {
  const rolled = maze(planted);

  it('is one of the maze, on a floor of the ones chosen, and nowhere dear', () => {
    assert.ok(BROUGHT_TO.every((n) => isCheapest(n)));
    const floors = CUBONS.slice(0, 40).map((cubon) => {
      const room = restroomOf(rolled, cubon, free);
      assert.deepEqual(restroomsFrom(rolled, room, 1)[0]?.room, room);
      return room.n;
    });
    assert.ok(floors.every((n) => new Set<number>(BROUGHT_TO).has(n)));
    assert.ok(new Set(floors).size > 5);
  });

  it('is the same whenever it is asked for, and another where that is taken', () => {
    const first = restroomOf(rolled, 'one', free);
    assert.deepEqual(restroomOf(rolled, 'one', free), first);
    const taken = roomKey(first);
    const next = restroomOf(rolled, 'one', (key) => key === taken);
    assert.notEqual(roomKey(next), taken);
  });
});
