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
import { CAT_PENS, MUG_PENS } from '../../figure';
import { catsNight, stretchAt } from '../../night';
import { catInAMug } from './cat-in-a-mug';

/** Its own faces, the water left out. */
const PENS = new Set([
  CAT_PENS.fill,
  CAT_PENS.ink,
  MUG_PENS.fill,
  MUG_PENS.ink,
]);

const nights = (await nightsOut('cat-in-a-mug', 8)).map(
  (night): Acted => ({
    act: catInAMug,
    night,
    isBody: ({ paint }) => paint !== undefined && PENS.has(paint),
  }),
);

await describe('the cat in a mug', async () => {
  await it('climbs out line by line, none of it out while it is on the paper', () => {
    for (const acted of nights) climbsLineByLine(acted);
  });

  await it('is in the room it is said to be in, on the floor and under the ceiling', () => {
    for (const acted of nights) {
      keepsToItsRoom(acted, { every: 23.7, sinks: 0.0025 });
    }
  });

  await it('walks clear of all there is in the rooms, whatever restroom it is out of', () => {
    let frames = 0;
    const ran: string[] = [];
    for (const [nth, acted] of nights.entries()) {
      const { creature, night, nightLasts, stays, inside } = acted.night;
      const instants = seconds(27 + nth / 3, nightLasts - 27, 26.3);
      frames += instants.length;
      const { roundOf } = catsNight(creature, night, stays);
      for (const { since, hits } of runsInto(acted, instants)) {
        const stay = stayAt(stays, since);
        const { does } = stretchAt(
          roundOf(stay, inside(stay.room)),
          Math.max(since, creature.climbTakes),
        );
        // Its hand is on the tap, among whatever is mounted over that.
        const isTap = hits.every(({ corners }) =>
          corners.every(([, up]) => up > 0.185),
        );
        if (does === 'fill' && isTap) continue;
        ran.push(`${does} at ${String(since)} of ${String(night)}`);
      }
    }
    // It may graze a handle, as anybody does.
    assert.ok(ran.length <= frames / 100, ran.join(', '));
  });

  await it('moves without a jump, over a threshold too', () => {
    for (const acted of nights.slice(0, 3)) {
      const { nightLasts } = acted.night;
      const instants = [
        ...seconds(0.5, 48, 0.37),
        ...seconds(48, nightLasts - 1, 11.37),
      ];
      // The quickest there is: a wet cat shaking itself.
      movesSmoothly(acted, instants, { step: 0.05, most: 0.05 });
    }
  });

  await it('names the same second on every frame of a sound', () => {
    const [acted] = nights;
    assert.ok(acted);
    assert.ok(soundsOnce(acted, seconds(0, 260, 0.23)) > 12);
  });
});
