import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Acted, nightsOut } from '../../../scene/index.test-only';
import { jarrensNight, type Round } from '../../night';
import { HOLDS_STILL } from '../../temper';
import { spokenBy } from '../../voice';
import { type Saying, sayingsIn } from './sayings';

const nights = await nightsOut('jarren', 6);

type Night = Acted['night'];

const roundsOf = ({ creature, night, stays, inside }: Night): Round[] => {
  const { roundOf } = jarrensNight(creature, night, stays);
  return stays.map((stay) => roundOf(stay, inside(stay.room)));
};

/** All she says of a night, room by room. */
const told = (night: Night) => roundsOf(night).map((round) => sayingsIn(round));

const rounds = nights.flatMap((night) => roundsOf(night));

const endOf = (saying: Saying): number =>
  saying.at + spokenBy(saying).lips.seconds;

describe('when Jarren says something', () => {
  it('is silent through a kick, and while she makes a noise of her own', () => {
    for (const round of rounds) {
      for (const saying of sayingsIn(round)) {
        const to = endOf(saying);
        for (const { does, from, to: until, cries } of round) {
          if (does === 'kick') {
            assert.ok(to <= from || saying.at >= until, saying.text);
          }
          for (const [cue, at] of cries) {
            if (cue === 'slap' || cue === 'squeak') continue;
            assert.ok(at > to || at < saying.at, `${cue} in ${saying.text}`);
          }
        }
      }
    }
  });

  it('says one thing at a time, with silence after it', () => {
    for (const round of rounds) {
      const said = sayingsIn(round);
      for (const [nth, saying] of said.entries()) {
        const next = said[nth + 1];
        assert.ok(next === undefined || next.at - endOf(saying) > 1.5);
      }
    }
  });

  it('is done before she stands still to kick, and before she leaves the room', () => {
    for (const round of rounds) {
      const over = round.at(-1)?.to ?? 0;
      for (const saying of sayingsIn(round)) assert.ok(endOf(saying) <= over);
      for (const [nth, { does, to }] of round.entries()) {
        if (does !== 'wait' || round[nth + 1]?.does !== 'kick') continue;
        const still = to - HOLDS_STILL;
        for (const saying of sayingsIn(round)) {
          assert.ok(endOf(saying) <= still || saying.at >= to, saying.text);
        }
      }
    }
  });

  it('is heard all night, and is silent for most of it', () => {
    for (const night of nights) {
      const said = roundsOf(night).flatMap((round) => sayingsIn(round));
      const share =
        said.reduce((sum, saying) => sum + endOf(saying) - saying.at, 0) /
        night.nightLasts;
      assert.ok(share > 0.08 && share < 0.35, String(share));
      const texts = new Set(said.map(({ text }) => text));
      assert.ok(texts.size > said.length / 2, `${texts.size}/${said.length}`);
    }
  });

  it('says the same on the same night, and other things on another', async () => {
    const [again] = await nightsOut('jarren', 1);
    const [first, second] = nights;
    assert.ok(again && first && second);
    assert.deepEqual(told(again), told(first));
    assert.notDeepEqual(told(second)[0], told(first)[0]);
  });
});
