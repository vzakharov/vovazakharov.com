import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { nightsOut } from '../../../scene/index.test-only';
import { HER_INK } from '../../figure/index.test-only';
import { jarrensNight } from '../../night';
import { sayingsIn } from '../../talk';
import { mouthAt, spokenBy } from '../../voice';
import { jarrenHeard } from './heard';
import { jarren } from './jarren';

const [night] = await nightsOut('jarren', 1);
assert.ok(night);
const { creature, night: nth, stays, inside, sceneAt } = night;
const { roundOf } = jarrensNight(creature, nth, stays);
const said = stays.flatMap((stay) =>
  sayingsIn(roundOf(stay, inside(stay.room))),
);

/** Whether the inside of her mouth is to be seen. */
const openAt = (since: number): boolean =>
  jarren(sceneAt(since)).quads.some(
    ({ paint }) => paint === HER_INK.mouth.paint,
  );

describe('Jarren out loud', () => {
  it('is told of a word once, from her lips, for as long as it lasts', () => {
    const [saying] = said;
    assert.ok(saying);
    const { seconds } = spokenBy(saying).lips;
    const heard = [-7, -1, 0.5 * seconds].map((off) =>
      jarrenHeard(sceneAt(saying.at + off)).find(
        ({ id }) => id === `jarren/${nth}/${saying.at.toFixed(2)}`,
      ),
    );
    assert.equal(new Set(heard.map((one) => one?.sinceEpoch)).size, 1);
    for (const one of heard) {
      assert.ok(one);
      assert.equal(one.cue, 'voice');
      const [u, up, v] = one.source;
      assert.ok(u > 0 && u < 1 && v > 0 && v < 1, String(one.source));
      assert.ok(up > 0.1 && up < 0.45, String(up));
    }
    const over = jarrenHeard(sceneAt(saying.at + seconds + 0.01));
    assert.ok(!over.some(({ id }) => id === heard[0]?.id));
  });

  it('has her mouth open over it, and shut when she is done', () => {
    for (const saying of said.slice(0, 40)) {
      const { seconds } = spokenBy(saying).lips;
      const open = Array.from({ length: 20 }, (_, share) =>
        mouthAt([saying], saying.at + (share / 20) * seconds),
      );
      assert.ok(Math.max(...open) > 0.3, saying.text);
      assert.equal(mouthAt([saying], saying.at - 0.01), 0);
      assert.equal(mouthAt([saying], saying.at + seconds + 0.05), 0);
    }
  });

  it('shows the inside of her mouth as she says it, and a pout before', () => {
    for (const saying of said.slice(0, 10)) {
      const { seconds } = spokenBy(saying).lips;
      const isOpen = Array.from({ length: 20 }, (_, share) =>
        openAt(saying.at + (share / 20) * seconds),
      );
      assert.ok(isOpen.includes(true), saying.text);
    }
    assert.ok(!openAt((said[0]?.at ?? 0) - 0.05));
  });
});
