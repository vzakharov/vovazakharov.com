import assert from 'node:assert/strict';
import { it } from 'node:test';

import { type Pinned, UNALTERED } from '@/cube/entities/ledger';
import { nightAt, roomKey, showingAt } from '@/cube/entities/world';
import { CREATURES, homeOf } from '@/cube/features/creatures';
import { plantedPace } from '@/cube/features/player';

import { rolled } from '../../../creatures/index.test-only';
import { wakingDue } from './due';

const [creature] = CREATURES;
if (creature === undefined) throw new Error('No creature');
const { name, pinnedAt } = creature;
const room = homeOf(rolled, creature, () => false);
const pace = plantedPace(room);
const { stirsAt, outAt, backAt } = nightAt(pace, {
  epochMs: Date.UTC(2027, 0, 1),
});
const { endsAt } = showingAt(pace, { epochMs: stirsAt });

type Hanging = Partial<Pinned> & { woken?: string[]; key?: string };

/** What is due at `epochMs` of those `woken`, with the creature's drawing hung in the room of `key` as `pinned` says. */
const dueAt = (
  epochMs: number,
  { woken = [name], key = roomKey(room), ...pinned }: Hanging = {},
) => {
  const drawings = new Map([[key, { pinnedAt, creature: name, ...pinned }]]);
  return wakingDue(woken, { world: { ...UNALTERED, drawings }, epochMs });
};

it('is due from the first stirring, and out from nightfall', () => {
  assert.equal(dueAt(stirsAt - 1000), null);
  for (const epochMs of [stirsAt + 1000, outAt - 1000])
    assert.deepEqual(dueAt(epochMs), { says: 'stirring', creature: name });
  for (const epochMs of [outAt + 1000, endsAt - 1000])
    assert.deepEqual(dueAt(epochMs), { says: 'out', creature: name });
});

it('is due no more once there is too little left of the night to come for', () => {
  assert.ok(endsAt < backAt);
  for (const epochMs of [endsAt + 1000, backAt - 1000, backAt + 1000])
    assert.equal(dueAt(epochMs), null);
});

it('is the same object for as long as it says the same', () => {
  assert.equal(dueAt(stirsAt + 1000), dueAt(stirsAt + 2000));
});

it('is never of a creature this page has not got, and passes on to the next', () => {
  const epochMs = outAt + 1000;
  assert.equal(dueAt(epochMs, { woken: [] }), null);
  assert.equal(dueAt(epochMs, { woken: ['made since'] }), null);
  assert.equal(dueAt(epochMs, { woken: ['made since', name] })?.creature, name);
});

it('is never of one whose drawing is gone from its wall', () => {
  const epochMs = outAt + 1000;
  assert.equal(dueAt(epochMs, { creature: undefined }), null);
  assert.equal(dueAt(epochMs, { fate: 'hidden' }), null);
});

it('is never of one whose restroom the world has made something else of', () => {
  const key = '20/264346/261280';
  for (let later = 0; later < 48 * 3_600_000; later += 600_000)
    assert.equal(dueAt(outAt + later, { key }), null);
});
