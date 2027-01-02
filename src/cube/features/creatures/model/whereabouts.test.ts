import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CREATURES } from './made';
import { nightOut } from './night.test-kit';
import { strayedTo } from './whereabouts';

const PACE = { speedup: 16, stoodAt: 3, isBackwards: false };

const nights = await Promise.all(
  CREATURES.map(async (creature) => nightOut(creature, PACE)),
);

describe('where a creature has gone to', () => {
  it('is each room of its stroll, from when it comes in until it goes on', () => {
    for (const { creature, home, stays, strolled, instantAt } of nights) {
      const strayed = stays.slice(1, -1);
      assert.ok(strayed.length > 2, creature.name);
      for (const stay of strayed) {
        for (const since of [stay.from + 0.1, stay.to - 0.1])
          assert.deepEqual(
            strayedTo(creature, home, instantAt(since), strolled),
            stay,
          );
      }
    }
  });

  it('is nowhere for as long as it is by its drawing, and by day', () => {
    for (const { creature, home, stays, strolled, instantAt } of nights) {
      const [out, back] = [stays[0], stays.at(-1)];
      assert.ok(out && back);
      const { to: leaves } = out;
      const { from: comesBack, to: dawn } = back;
      for (const since of [-10, 1, leaves - 1, comesBack + 1, dawn + 10])
        assert.equal(
          strayedTo(creature, home, instantAt(since), strolled),
          null,
          `${creature.name} ${String(since)}`,
        );
    }
  });

  it('is not known until its stroll is', () => {
    for (const { creature, home, stays, instantAt } of nights) {
      const at = instantAt((stays[1]?.from ?? 0) + 1);
      assert.equal(
        strayedTo(creature, home, at, () => null),
        null,
      );
    }
  });
});
