import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stayAt } from '@/cube/features/creatures';

import {
  type Acted,
  climbsLineByLine,
  keepsToItsRoom,
  movesSmoothly,
  nightsOut,
  runsInto,
  seconds,
  soundsOnce,
} from '../../../scene/index.test-only';
import { PEN_INKS } from '../../figure';
import { type Round, sidelongsNight, stretchAt } from '../../night';
import { sidelong } from './sidelong';

/** How thick a leg of it is: folded round an edge, a foot dips so far into the plaster at the most. */
const THICK = 0.004;

const PENS = new Set<number>(Object.values(PEN_INKS));

const nights = (await nightsOut('sidelong', 8)).map(
  (night): Acted => ({
    act: sidelong,
    night,
    isBody: ({ paint }) => paint !== undefined && PENS.has(paint),
  }),
);

/** Its rounds of a night, in turn. */
const roundsOf = ({
  night: { creature, night, stays, inside },
}: Acted): Round[] => {
  const { roundOf } = sidelongsNight(creature, night, stays);
  return stays.map((stay) => roundOf(stay, inside(stay.room)));
};

await describe('the one with its head on its side', async () => {
  await it('climbs out line by line, none of it out while it is on the paper', () => {
    for (const acted of nights) climbsLineByLine(acted);
  });

  await it('greets itself in a mirror first thing, and ends each night with its head up before one', () => {
    for (const acted of nights) {
      const done = roundsOf(acted)
        .flat()
        .flatMap((stretch) => (stretch.does === 'go' ? [] : [stretch.doing]));
      assert.equal(done[0], 'mirror');
      assert.deepEqual(done.slice(-3), ['undo', 'admire', 'retie']);
    }
  });

  await it('goes from one thing to the next without a gap, as long as it is in a room', () => {
    for (const acted of nights) {
      const { creature, nightLasts } = acted.night;
      let now = creature.climbTakes;
      for (const { from, to } of roundsOf(acted).flat()) {
        assert.ok(Math.abs(from - now) < 1e-6 && to > from);
        now = to;
      }
      assert.ok(Math.abs(now - (nightLasts - creature.climbTakes)) < 1e-6);
    }
  });

  await it('goes over floors, walls and ceilings', () => {
    const faces = new Set(
      nights.flatMap((acted) =>
        roundsOf(acted)
          .flat()
          .flatMap((stretch) =>
            stretch.does === 'go' ? [] : [stretch.where.face],
          ),
      ),
    );
    assert.equal(faces.size, 6);
  });

  await it('is in the room it is said to be in, between its floor and its ceiling', () => {
    for (const acted of nights) {
      keepsToItsRoom(acted, { every: 13.7, sinks: THICK, rises: THICK });
    }
  });

  await it('goes clear of all there is in the rooms, whatever restroom it is out of', () => {
    let frames = 0;
    const ran: string[] = [];
    for (const [nth, acted] of nights.entries()) {
      const { creature, night, nightLasts, stays, inside } = acted.night;
      const instants = seconds(23 + nth / 3, nightLasts - 23, 17.3);
      frames += instants.length;
      const { roundOf } = sidelongsNight(creature, night, stays);
      for (const { since } of runsInto(acted, instants)) {
        const stay = stayAt(stays, since);
        const now = stretchAt(roundOf(stay, inside(stay.room)), since);
        const does = now.does === 'go' ? 'goes' : now.doing;
        ran.push(`${does} at ${String(since)} of ${String(night)}`);
      }
    }
    assert.ok(ran.length <= frames / 100, ran.join(', '));
  });

  await it('moves without a jump, over a threshold too', () => {
    for (const acted of nights.slice(0, 3)) {
      const { nightLasts } = acted.night;
      const instants = [
        ...seconds(0.5, 60, 0.23),
        ...seconds(60, nightLasts - 1, 7.37),
      ];
      // The quickest there is: about a corner at a run.
      movesSmoothly(acted, instants, { step: 0.02, most: 0.065 });
    }
  });

  await it('names the same second on every frame of a sound', () => {
    const [acted] = nights;
    assert.ok(acted);
    assert.ok(soundsOnce(acted, seconds(0, 260, 0.23)) > 12);
  });
});
