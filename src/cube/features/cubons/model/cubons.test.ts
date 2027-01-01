import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Inked,
  PEN_KINDS,
  strokesSchema,
} from '@/cube/shared/backend-protocol';
import { hex, lookGap, oklab } from '@/cube/shared/lib/colour';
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
const PENS = CUBONS.flatMap((cubon) => pensOf(cubon));
const SHEET = { room: '20/3/3', beat: 5 };
const PEN: Inked = { kind: 'pencil', ink: 0x11_22_33 };

const lookOf = ({ ink }: Inked) => oklab(hex(ink));

/** A twelfth of the colour wheel, in radians: nearer than that, two hues are one. */
const TWELFTH = Math.PI / 6;

/** Which sixth of the colour wheel `pen`'s ink is in. */
const sixthOf = (pen: Inked): number => {
  const [, red, yellow] = lookOf(pen);
  return Math.floor((3 * (Math.atan2(yellow, red) + Math.PI)) / Math.PI) % 6;
};

describe('the pens of a cubon', () => {
  it('are one of each kind, and can all be drawn with', () => {
    for (const cubon of CUBONS) {
      const pens = pensOf(cubon);
      assert.deepEqual(
        pens.map(({ kind }) => kind),
        PEN_KINDS,
      );
      const strokes = pens.map((pen) => ({ ...pen, points: [1, 1] }));
      assert.deepEqual(strokesSchema.parse(strokes), strokes);
    }
  });

  it('are each of a hue of its own, in all but a few sets', () => {
    const few = CUBONS.filter((cubon) => {
      const hues = pensOf(cubon)
        .map((pen) => lookOf(pen))
        // One nearer to grey than that is of no hue to speak of.
        .filter(([, red, yellow]) => Math.hypot(red, yellow) > 0.05)
        .map(([, red, yellow]) => Math.atan2(yellow, red));
      return hues.some((a, nth) =>
        hues.slice(nth + 1).some((b) => Math.cos(a - b) > Math.cos(TWELFTH)),
      );
    });
    assert.ok(few.length < 0.06 * CUBONS.length, String(few.length));
  });

  it('show on paper, those that draw thin farther off white than the rest', () => {
    for (const pen of PENS) {
      const isThin = pen.kind === 'ballpoint' || pen.kind === 'pencil';
      const off = lookGap(lookOf(pen), [1, 0, 0]);
      assert.ok(off > (isThin ? 0.35 : 0.22), `${pen.kind}: ${String(off)}`);
    }
  });

  it('come in colours from all round the wheel, whichever the kind', () => {
    for (const kind of PEN_KINDS) {
      const ofKind = PENS.filter((pen) => pen.kind === kind);
      assert.equal(new Set(ofKind.map((pen) => sixthOf(pen))).size, 6, kind);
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
