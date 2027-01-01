import assert from 'node:assert/strict';
import { it } from 'node:test';

import { type Pinned, UNALTERED } from '@/cube/entities/ledger';
import {
  nightsFrom,
  restroomPace,
  roomKey,
  showingAt,
} from '@/cube/entities/world';
import { CREATURES, homeOf } from '@/cube/features/creatures';

import { inside, rolled } from '../../../creatures/index.test-only';
import { wakingDue } from './due';

const [creature] = CREATURES;
if (creature === undefined) throw new Error('No creature');
const { name, pinnedAt } = creature;
const room = homeOf(rolled, creature, () => false);
const pace = restroomPace(room, inside(room).grain);
const [night] = nightsFrom(pace, { epochMs: Date.UTC(2027, 0, 1) }, 1);
if (night === undefined) throw new Error('No night');
const { stirsAt, outAt, backAt } = night;
const { endsAt } = showingAt(pace, { epochMs: stirsAt });

/** What is due at `epochMs` of those `woken`, with the creature's drawing hung as `pinned` says. */
const dueAt = (
  epochMs: number,
  { woken = [name], ...pinned }: Partial<Pinned> & { woken?: string[] } = {},
) => {
  const hung = { pinnedAt, creature: name, ...pinned };
  const drawings = new Map([[roomKey(room), hung]]);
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
