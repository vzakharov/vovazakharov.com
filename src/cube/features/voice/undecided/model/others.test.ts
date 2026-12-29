import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { noise } from '@/sound/shared/signal';

import { diceOf } from '../../speaking';
import { othersIn, spellsOf } from './others';

/** Two heaves, and the spells of the cries of sixty seeds over them. */
const HEAVES = [
  { from: 0.3, to: 2.3 },
  { from: 2.6, to: 5 },
];
const CRIES = Array.from({ length: 60 }, (_, seed) =>
  spellsOf(diceOf(seed), HEAVES),
);

/** How many other folds sound in each fiftieth of a second of a cry. */
const soundingIn = (spells: (typeof CRIES)[number]): number[] =>
  Array.from({ length: 250 }, (_, nth) => {
    const t = (nth + 0.5) / 50;
    return spells.filter(({ from, to }) => t > from && t < to).length;
  });

describe('spellsOf', () => {
  it('has others sound at times, in some cries never and in none all the time', () => {
    const cries = CRIES.map((spells) => soundingIn(spells));
    const silent = cries.filter((each) => each.every((count) => count === 0));
    assert.ok(silent.length > 5 && silent.length < 25, String(silent.length));
    assert.ok(cries.every((each) => each.includes(0)));
    const beside = cries.flat().filter((count) => count > 0);
    const share = beside.length / cries.flat().length;
    assert.ok(share > 0.15 && share < 0.45, String(share));
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((count) => beside.includes(count)),
      [true, true, true, true, false],
    );
  });

  it('keeps each inside its heave', () => {
    for (const { from, to } of CRIES.flat()) {
      assert.ok(
        HEAVES.some((heave) => from >= heave.from && to <= heave.to + 1e-9),
      );
    }
  });
});

describe('othersIn', () => {
  it('changes nothing while no other sounds, and adds to it while one does', () => {
    const spell = { from: 1, to: 2, parts: -5, parting: 0.2, wildness: 1 };
    const others = othersIn([spell], 8000, noise(1));
    const strain = { beating: 200, wild: 0, halved: 0, gusts: 0 };
    const heardAt = (t: number): number[] => {
      others.steer(t, 0.001);
      return Array.from({ length: 80 }, () => others.with(0.5, strain));
    };
    assert.deepEqual(new Set(heardAt(0.9)), new Set([0.5]));
    assert.ok(new Set(heardAt(1.5)).size > 10);
    assert.deepEqual(new Set(heardAt(2.1)), new Set([0.5]));
  });
});
