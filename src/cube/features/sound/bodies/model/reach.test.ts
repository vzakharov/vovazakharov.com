import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HUNT_SPEED } from '@/cube/shared/lib/body';

import { cutoffAt, hushAt, LAWS, levelAt, type Reach } from './reach';

const at = (sidesOff: number, walls = 0): Reach => ({
  position: [0, 0, -sidesOff],
  sidesOff,
  walls,
});

describe('levelAt', () => {
  it('falls with distance and with every wall, to nothing at its reach', () => {
    for (const law of Object.values(LAWS)) {
      const levels = [0, 0.5, 1, 2].map((sidesOff) =>
        levelAt(law, at(sidesOff)),
      );
      assert.deepEqual(
        levels,
        levels.toSorted((a, b) => b - a),
      );
      assert.ok(levels.every((level) => level <= 1));
      assert.ok(levelAt(law, at(1, 1)) < levelAt(law, at(1)));
      assert.equal(levelAt(law, at(law.carries)), 0);
    }
  });

  it('carries a scream eight rooms and four walls off, over every step', () => {
    const far = levelAt(LAWS.scream, at(8, 4));
    // The cube's quietest floors hum at a few thousandths.
    assert.ok(far > 0.01, String(far));
    assert.equal(levelAt(LAWS.running, at(8, 4)), 0);
  });

  it('gives whoever stands still some seconds of a revenant’s steps', () => {
    const heardFrom = [2.4, 2.2, 2, 1.8].find(
      (sidesOff) => levelAt(LAWS.hunting, at(sidesOff)) > 0.005,
    );
    assert.ok((heardFrom ?? 0) / HUNT_SPEED > 5);
  });
});

describe('cutoffAt', () => {
  it('dulls what is far, and what is behind a wall far more', () => {
    assert.ok(cutoffAt(at(4)) < cutoffAt(at(1)));
    assert.ok(cutoffAt(at(1, 1)) < cutoffAt(at(4)) / 2);
    assert.ok(cutoffAt(at(1, 3)) < cutoffAt(at(1, 1)));
  });
});

describe('hushAt', () => {
  it('takes a room down as a revenant nears in it, not from behind a wall', () => {
    assert.ok(hushAt(at(0.4)) < hushAt(at(1.4)));
    assert.equal(hushAt(at(3)), 1);
    assert.equal(hushAt(at(0.4, 1)), 1);
  });
});
