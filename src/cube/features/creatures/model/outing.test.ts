import assert from 'node:assert/strict';
import test from 'node:test';

import {
  maze,
  planted,
  restroomSomewhere,
  roomKey,
} from '@/cube/entities/world';

import { type Creature, CREATURES } from './made';
import { homesAmong, madeOf, outingOf } from './outing';

const HOUR_MS = 3_600_000;
/** A clock that runs true and stood at midnight at the epoch: its night lasts from 20:00 to 04:00 UTC. */
const TRUE = { speedup: 1, stoodAt: 0, isBackwards: false };
const ONE: Creature = {
  name: 'one',
  lines: {},
  climbTakes: 30,
  leaves: {},
  strolls: null,
  whatItIs: 'One.',
  title: 'One',
  byline: 'The one',
  lede: 'One.',
  restroom: '3/1/2',
  pinnedAt: 7,
};
const PINNED = { creature: 'one' };

const outAt = (oclock: number, pinned = PINNED) =>
  outingOf(pinned, TRUE, { epochMs: oclock * HOUR_MS }, [ONE]);

await test('a creature is of the drawing that names it alone, and of none that is hidden', () => {
  assert.equal(madeOf(PINNED, [ONE]), ONE);
  assert.equal(madeOf({}, [ONE]), null);
  assert.equal(madeOf({ ...PINNED, creature: 'another' }, [ONE]), null);
  assert.equal(madeOf(undefined, [ONE]), null);
  assert.equal(madeOf({ ...PINNED, fate: 'hidden' }, [ONE]), null);
});

await test('it is out by night alone, all of it but as it climbs', () => {
  assert.equal(outAt(12), null);
  assert.equal(outAt(19.99), null);
  assert.equal(outAt(4.01), null);
  assert.equal(outAt(20)?.climbedFor, 0);
  assert.equal(outAt(20 + 10 / 3600)?.climbedFor.toFixed(3), '10.000');
  assert.equal(outAt(23)?.climbedFor, ONE.climbTakes);
  assert.equal(outAt(28 - 20 / 3600)?.climbedFor.toFixed(3), '20.000');
});

await test('it knows how long it has been out, and has left', () => {
  const outing = outAt(23);
  assert.ok(outing !== null);
  assert.equal(outing.sinceDusk.toFixed(3), '10800.000');
  assert.equal(outing.untilDawn.toFixed(3), '18000.000');
  assert.notEqual(outing.night, outAt(47)?.night);
});

await test('it climbs out of a restroom alone, and of none the world has taken since', () => {
  const rolled = maze(planted);
  const restroom = restroomSomewhere(rolled, 20, { across: 7n, down: 9n });
  const [creature] = CREATURES;
  assert.ok(restroom !== null && creature !== undefined);
  const hung = { creature: creature.name };
  const [home, another] = [roomKey(restroom.room), '14/5438/4282'];
  const [tunnel, platform] = ['20/264346/261280', '20/264344/261289'];
  const drawings = new Map<string, Partial<typeof hung>>([
    [tunnel, hung],
    [home, hung],
    [platform, hung],
    [another, {}],
  ]);
  assert.deepEqual(homesAmong(rolled, drawings), [[creature, restroom.room]]);
});
