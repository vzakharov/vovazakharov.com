import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { asDrawing, CREATURES } from '@/cube/features/happenings';

import { leavingAt, stillOn } from './leaving';

/** `creature`'s sheet `climbedFor` so many seconds into the climb, as it is painted. */
const sheetAt = (creature: (typeof CREATURES)[number], climbedFor: number) =>
  stillOn(creature, leavingAt({ creature, climbedFor }).shown ?? 0);

describe('the sheet a creature climbs out of', () => {
  it('is whole as the creature starts out, and keeps only what never leaves once it is out', () => {
    for (const creature of CREATURES) {
      const { lines, leaves, climbTakes } = creature;
      assert.deepEqual(sheetAt(creature, 0), asDrawing(lines));
      const stay = Object.entries(lines).filter(([line]) => !(line in leaves));
      assert.deepEqual(
        sheetAt(creature, climbTakes),
        stay.map(([, stroke]) => stroke),
      );
    }
  });

  it('has each line until the very second that leaves', () => {
    for (const creature of CREATURES) {
      for (const [line, at] of Object.entries(creature.leaves)) {
        const stroke = creature.lines[line];
        assert.ok(stroke !== undefined, `${creature.name} has no ${line}`);
        assert.ok(at > 0 && at <= creature.climbTakes);
        assert.ok(sheetAt(creature, at - 1e-6).includes(stroke));
        assert.ok(!sheetAt(creature, at).includes(stroke));
      }
    }
  });

  it('has the frames to come next either way painted with the one shown', () => {
    for (const creature of CREATURES) {
      const times = [...new Set(Object.values(creature.leaves))];
      for (const at of times) {
        const { frames, shown } = leavingAt({
          creature,
          climbedFor: at - 1e-6,
        });
        assert.ok(shown !== null && frames[0] === shown);
        const after = leavingAt({ creature, climbedFor: at }).shown;
        assert.ok(after === null || frames.includes(after));
      }
    }
  });
});
