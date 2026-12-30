import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { stayAt } from '@/cube/features/creatures';

import {
  type Acted,
  bodyAt,
  climbsLineByLine,
  jumped,
  nightsOut,
  runsInto,
  seconds,
  soundsOnce,
} from '../../../scene/index.test-only';
import { CAT_PENS, MUG_PENS } from '../../figure';
import { nightOf, stretchAt } from '../../night';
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
      const { nightLasts, stays } = acted.night;
      for (const since of seconds(3, nightLasts - 3, 23.7)) {
        const { room } = stayAt(stays, since);
        const body = bodyAt(acted, since);
        assert.ok(body.length > 0);
        for (const quad of body) {
          assert.deepEqual(quad.room, room);
          for (const [, up] of quad.corners) {
            assert.ok(up > -0.0025 && up < CEILING_HEIGHT, String(since));
          }
        }
      }
    }
  });

  await it('walks clear of all there is in the rooms, whatever restroom it is out of', () => {
    let frames = 0;
    const ran: string[] = [];
    for (const [nth, acted] of nights.entries()) {
      const { creature, night, nightLasts, stays, inside } = acted.night;
      const instants = seconds(27 + nth / 3, nightLasts - 27, 26.3);
      frames += instants.length;
      const { roundOf } = nightOf(creature, night, stays);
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
    const step = 0.05;
    for (const acted of nights.slice(0, 3)) {
      const { nightLasts, stays } = acted.night;
      const thresholds = stays.slice(1).map(({ from }) => from - step / 2);
      for (const since of [
        ...seconds(0.5, 48, 0.37),
        ...seconds(48, nightLasts - 1, 11.37),
        ...thresholds,
      ]) {
        const farthest = jumped(acted, since, step);
        // The quickest there is: a wet cat shaking itself.
        assert.ok(
          farthest === null || farthest < 0.05,
          `${String(farthest)} at ${String(since)} of ${String(acted.night.night)}`,
        );
      }
    }
  });

  await it('names the same second on every frame of a sound', () => {
    const [acted] = nights;
    assert.ok(acted);
    assert.ok(soundsOnce(acted, seconds(0, 260, 0.23)) > 12);
  });
});
