import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Input, type Player, STILL } from '../../../body';
import { play } from '../../../play';
import { allOpen, fire, FRAME, view } from '../../../play/index.test-only';
import {
  BOX,
  held,
  lastOf,
  lit,
  order,
  OTHER_BOX,
  through,
} from '../../match/index.test-only';
import { handsOf } from './hands';

const under = { isLowered: true, left: 3 };

/** `from` and what comes of it for `seconds` of the page showing something over the walk, `input` its first frame. */
const lowered = (from: Player, seconds: number, input: Input = STILL) =>
  through(
    play(from, { ...input, ...under }, FRAME, allOpen, null),
    seconds,
    under,
  );

const down = lastOf(lowered(held, 1));

describe('a matchbox in the way of what the page shows', () => {
  it('goes out of sight and stays in the hands, and is back up after', () => {
    assert.equal(down.match?.handsUp, 0);
    assert.equal(down.match.box, BOX);
    assert.deepEqual(handsOf(down), []);
    assert.equal(lastOf(through(down, 1, { left: 3 })).match?.handsUp, 1);
  });

  it('comes up for a match to be struck, and is down again with the next', () => {
    const struck = lastOf(lowered(down, 1.5, fire));
    assert.equal(struck.match?.state, 'lit');
    assert.equal(struck.match.handsUp, 1);
    const after = lastOf(lowered(struck, 13));
    assert.equal(after.match?.state, 'fresh');
    assert.equal(after.match.handsUp, 0);
  });

  it('is not put down with its match burning', () => {
    assert.equal(lastOf(lowered(lit, 1)).match?.handsUp, 1);
  });

  it('is not looked at, and another comes out in its place unseen', () => {
    assert.ok(lowered(down, 1, view).every(({ match }) => !match?.viewing));
    const played = lowered(down, 1, order({ box: OTHER_BOX }));
    assert.equal(lastOf(played).match?.box, OTHER_BOX);
    assert.ok(played.every(({ match }) => (match?.handsUp ?? 0) === 0));
  });
});
