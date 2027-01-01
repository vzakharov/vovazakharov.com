import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { minus } from '@/cube/entities/world';

import { nightsOut } from '../../../scene/index.test-only';
import { partsOf, STRAIGHT_HAIR } from '../../figure';
import { COUNTS, nobodysNight, WEARS } from '../../night';
import { spokenBy } from '../../speech';
import { type Followed, hairAt } from './hairs';
import { saidIn } from './heard';
import { followedIn } from './outing';

const nights = await nightsOut('nobody-in-it', 5);

/** Its rounds of the rooms it only comes into and goes out of. */
const rounds = nights.flatMap((told) => {
  const { creature, night, stays, inside, nightLasts, sceneAt } = told;
  const { planned, roundOf } = nobodysNight(creature, night, stays);
  return planned
    .filter(({ during }) => during.enters !== null && during.leaves !== null)
    .map(({ during: stay }) => {
      const round = roundOf(stay, inside(stay.room));
      const scene = sceneAt(stay.from);
      const followed = followedIn(stay, round, scene, nightLasts, null);
      return { stay, round, followed, nightLasts };
    });
});

/** How far off the rest of it a hair stands, over the floor and up from that. */
function astray(
  followed: Followed,
  name: string,
  t: number,
): { off: number; up: number } {
  const rooted = partsOf(followed.lines).hairs.get(name);
  assert.ok(rooted);
  const place = hairAt(followed, name, t);
  const [u, up, v] = minus(
    place(rooted.grows, 0),
    followed.postureAt(t).held.stands,
  );
  return { off: Math.hypot(u, v), up };
}

describe('the hairs of the disguise', () => {
  const stretches = rounds.flatMap(({ round, followed }) =>
    round.spells.map((stretch) => ({ stretch, followed })),
  );

  it('are ten as it counts them, and eleven once the straight one has come after', () => {
    const counts = stretches.filter(({ stretch }) => stretch.does === 'count');
    assert.ok(counts.length > 0);
    for (const { stretch, followed } of counts) {
      const late = (into: number) =>
        astray(followed, STRAIGHT_HAIR, stretch.from + into);
      const { off: farOff } = late(COUNTS.wonders);
      const { off: back } = late(COUNTS.last);
      assert.ok(farOff > back + 0.05, `${String(farOff)}, ${String(back)}`);
    }
  });

  it('are still up on a thing it has slid off, and one after another back on it', () => {
    const worn = stretches.filter(
      ({ stretch }) => stretch.does === 'wear' && stretch.head.eyesUp > 0.2,
    );
    assert.ok(worn.length > 0);
    for (const { stretch, followed } of worn) {
      const highest = (into: number) =>
        astray(followed, 'hair-6', stretch.from + into).up;
      const [off, on] = [
        highest(WEARS.slides.to + 0.5),
        highest(WEARS.holds[0] ?? 0),
      ];
      assert.ok(off > on + 0.05, `${String(off)}, ${String(on)}`);
      assert.ok(Math.abs(highest(WEARS.gets_up.to) - on) < 0.05);
    }
  });
});

describe('what the disguise has to say in a stay', () => {
  it('is said a line at a time', () => {
    for (const { stay, round, nightLasts } of rounds) {
      let free = stay.from;
      for (const saying of saidIn(stay, round, nightLasts)) {
        assert.ok(saying.at >= free, saying.text);
        free = saying.at + spokenBy(saying).lips.seconds;
      }
      assert.ok(free <= stay.to);
    }
  });
});
