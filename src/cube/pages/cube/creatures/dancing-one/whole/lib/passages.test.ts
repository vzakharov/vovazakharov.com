import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  bodyIn,
  feetIn,
  isMuddled,
  landingsIn,
  type Moves,
  PASSAGE,
  passageOf,
} from './passages';

const shown = Array.from({ length: 200 }, (_, nth) =>
  passageOf({ night: 0, nth }),
);
const kinds = new Map(shown.map((passage) => [passage.does, passage]));

/** Holds a passage to doing nothing to one at an instant, whole turns apart. */
function leavesAlone({
  turnedBy,
  carried,
  held,
}: Moves<Readonly<Record<string, number>>>): void {
  const rounds = turnedBy / (2 * Math.PI);
  assert.ok(Math.abs(rounds - Math.round(rounds)) < 1e-9);
  for (const off of [carried, ...Object.values(held)]) {
    assert.ok(Math.abs(off ?? 0) < 1e-9, JSON.stringify(held));
  }
}

await describe('a passage', async () => {
  await it('leaves either as they were, at both its ends', () => {
    for (const passage of kinds.values()) {
      for (const into of [0, PASSAGE]) {
        leavesAlone(feetIn(passage, into));
        for (const muddled of [false, true]) {
          const { sleeves, ...moves } = bodyIn(passage, into, muddled);
          leavesAlone({ ...moves, held: { ...moves.held, ...sleeves } });
        }
      }
    }
  });

  await it('is any of the eight in the course of a night', () => {
    assert.equal(kinds.size, 8);
  });

  await it('lands on a beat of its own or half way between two, the first at once', () => {
    for (const passage of kinds.values()) {
      const beats = landingsIn(passage).map(([beat]) => beat);
      assert.equal(beats[0], 0);
      for (const beat of beats) {
        assert.ok(beat < PASSAGE && Number.isInteger(2 * beat));
      }
    }
  });

  await it('is got wrong by the big one less and less as the night goes, and now and then even at dawn', () => {
    const wrong = [0, 0.5, 1].map(
      (spent) => shown.filter((passage) => isMuddled(passage, spent)).length,
    );
    const [atDusk = 0, atMidnight = 0, atDawn = 0] = wrong;
    assert.ok(atDusk > atMidnight && atMidnight > atDawn && atDawn > 0);
  });
});
