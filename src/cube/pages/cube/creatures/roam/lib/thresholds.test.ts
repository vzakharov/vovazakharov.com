import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { swingsOf, swung } from './thresholds';

const through = { crosses: 100, speed: 0.2, trails: 0.1 };
const door = { n: 3, x: 1n, y: 1n, isEast: true, toward: 1 } as const;

describe('a door gone through', () => {
  it('swings, stands open for whoever goes through, and falls to after the last of them', () => {
    const { opens, open, falls, shut } = swingsOf(through);
    assert.ok(opens < open && open < 100);
    assert.ok(falls > 100 && falls < shut);
  });

  it('flies open all at once where it is kicked, and falls to as any other', () => {
    const [pushed, kicked] = [
      swingsOf(through),
      swingsOf({ ...through, kicks: true }),
    ];
    assert.ok(kicked.opens > pushed.open);
    assert.ok(kicked.open < 100);
    assert.ok(kicked.open - kicked.opens < (pushed.open - pushed.opens) / 4);
    assert.equal(kicked.falls, pushed.falls);
    assert.equal(kicked.shut, pushed.shut);
  });

  it('is open to a right angle and shut outside all that', () => {
    const { opens, open, shut } = swingsOf(through);
    assert.equal(swung(door, through, opens), null);
    assert.equal(swung(door, through, shut), null);
    assert.equal(swung(door, through, open)?.angle, Math.PI / 2);
  });
});
