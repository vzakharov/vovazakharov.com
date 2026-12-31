import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { nightsOut, seconds } from '../../../scene/index.test-only';
import { dancersNight } from '../../night';
import { diceOf } from '../../numbers';
import { type Afoot, LATE, passagesOf } from './afoot';
import { bodyAfoot, feetAfoot } from './gait';

/** Every way either goes in some nights, `at` any second of it. */
const ways = (await nightsOut('dancing-one', 4)).flatMap(
  ({ creature, night, stays, inside, nightLasts }) => {
    const { beats, roundOf } = dancersNight(creature, night, stays);
    return stays.flatMap((stay) => {
      const { bill, floors } = roundOf(stay, inside(stay.room));
      return bill.flatMap((walk) =>
        walk.does === 'walk'
          ? {
              walk,
              at: (sinceDusk: number): Afoot => ({
                walk,
                night,
                nightLasts,
                floor: floors.body,
                throws: diceOf(night, 0),
                now: { sinceDusk, beats },
              }),
            }
          : [],
      );
    });
  },
);

await describe('a way of the two of them', async () => {
  await it('goes where it would and gets there when it would, however it is danced', () => {
    for (const { walk, at } of ways) {
      const { feet, body } = walk.goes;
      for (const second of seconds(feet.from, feet.to, 3.1)) {
        const { u, v } = feetAfoot(at(second)).feet;
        const meant = feet.going.at(second - feet.from);
        assert.deepEqual([u, v], [meant.u, meant.v]);
      }
      for (const second of seconds(body.from, body.to, 3.1)) {
        const { u, v } = bodyAfoot(at(second));
        const meant = body.going.at(second - body.from);
        assert.deepEqual([u, v], [meant.u, meant.v]);
      }
    }
  });

  await it('is danced for the most part, the big one copying some beats late what it saw the feet do', () => {
    let [beatsGone, danced, copied] = [0, 0, 0];
    for (const { walk, at } of ways) {
      const { from, to } = walk.goes.feet;
      const afoot = at(from);
      const { beats } = afoot.now;
      const [feet, body] = [
        passagesOf('feet', afoot),
        passagesOf('body', afoot),
      ];
      const first = Math.ceil(beats.at(from));
      for (const beat of seconds(first, beats.at(to), 1)) {
        const [shown, tried] = [feet(beat), body(beat + LATE.body)];
        beatsGone += 1;
        if (shown !== null) danced += 1;
        if (tried === null) continue;
        copied += 1;
        assert.deepEqual(tried.passage, shown?.passage);
        assert.equal(tried.begunOn, (shown?.begunOn ?? 0) + LATE.body);
      }
    }
    assert.ok(
      danced > beatsGone / 2,
      `${String(danced)} of ${String(beatsGone)}`,
    );
    assert.ok(copied > danced / 2, `${String(copied)} of ${String(danced)}`);
  });
});
