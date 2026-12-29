import assert from 'node:assert/strict';
import test from 'node:test';

import type { Creature } from './made';
import { CLIMBS, madeOf, outingOf } from './outing';

const HOUR_MS = 3_600_000;
/** A clock that runs true and stood at midnight at the epoch: its night lasts from 20:00 to 04:00 UTC. */
const TRUE = { speedup: 1, stoodAt: 0, isBackwards: false };
const RESTROOM = '3/1/2';
const PINNED = { pinnedAt: 7 };
const ONE: Creature = {
  name: 'one',
  whatItIs: 'One.',
  hangsIn: 'live',
  restroom: RESTROOM,
  ...PINNED,
};

const outAt = (oclock: number, pinned = PINNED) =>
  outingOf(RESTROOM, pinned, TRUE, { epochMs: oclock * HOUR_MS }, [ONE]);

await test('a creature is of its very drawing alone, and of none that is hidden', () => {
  assert.equal(madeOf(RESTROOM, PINNED, [ONE]), ONE);
  assert.equal(madeOf('3/1/3', PINNED, [ONE]), null);
  assert.equal(madeOf(RESTROOM, { pinnedAt: 8 }, [ONE]), null);
  assert.equal(madeOf(RESTROOM, undefined, [ONE]), null);
  assert.equal(madeOf(RESTROOM, { ...PINNED, fate: 'hidden' }, [ONE]), null);
});

await test('it is out by night alone, all of it but as it climbs', () => {
  assert.equal(outAt(12), null);
  assert.equal(outAt(19.99), null);
  assert.equal(outAt(4.01), null);
  assert.equal(outAt(20)?.offPaper, 0);
  assert.equal(outAt(20 + CLIMBS / 2 / 3600)?.offPaper.toFixed(3), '0.500');
  assert.equal(outAt(23)?.offPaper, 1);
  assert.equal(outAt(28 - CLIMBS / 4 / 3600)?.offPaper.toFixed(3), '0.250');
});

await test('it knows how long it has been out, and has left', () => {
  const outing = outAt(23);
  assert.ok(outing !== null);
  assert.equal(outing.sinceDusk.toFixed(3), '10800.000');
  assert.equal(outing.untilDawn.toFixed(3), '18000.000');
  assert.notEqual(outing.night, outAt(47)?.night);
});
