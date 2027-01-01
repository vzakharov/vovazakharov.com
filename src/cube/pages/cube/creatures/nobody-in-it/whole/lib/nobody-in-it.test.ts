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
import { nobodysNight, stretchAt } from '../../night';
import { nobodyInIt } from './nobody-in-it';

const nights = (await nightsOut('nobody-in-it', 8)).map(
  (night): Acted => ({ act: nobodyInIt, night, isBody: () => true }),
);

/** What it is doing `since` dusk. */
function doingAt({ night: told }: Acted, since: number): string {
  const { creature, night, stays, inside } = told;
  const stay = stayAt(stays, since);
  const round = nobodysNight(creature, night, stays).roundOf(
    stay,
    inside(stay.room),
  );
  return stretchAt(round, Math.max(since, creature.climbTakes)).does;
}

await describe('the disguise with nobody in it', async () => {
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
            assert.ok(
              up > -0.0025 && up < CEILING_HEIGHT,
              `${String(up)} up, ${doingAt(acted, since)} at ${String(since)}`,
            );
          }
        }
      }
    }
  });

  await it('goes clear of all there is in the rooms, but for what it is on', () => {
    let frames = 0;
    const ran: string[] = [];
    for (const [nth, acted] of nights.entries()) {
      const { night, nightLasts } = acted.night;
      const instants = seconds(47 + nth / 3, nightLasts - 47, 26.3);
      frames += instants.length;
      for (const { since } of runsInto(acted, instants)) {
        const does = doingAt(acted, since);
        ran.push(`${does} at ${String(since)} of ${String(night)}`);
      }
    }
    assert.ok(ran.length <= frames / 50, ran.join(', '));
  });

  await it('moves without a jump, over a threshold too', () => {
    const step = 0.05;
    for (const acted of nights.slice(0, 3)) {
      const { night, nightLasts, stays } = acted.night;
      const thresholds = stays.slice(1).map(({ from }) => from - step / 2);
      for (const since of [
        ...seconds(0.5, 58, 0.37),
        ...seconds(58, nightLasts - 1, 7.37),
        ...thresholds,
      ]) {
        const farthest = jumped(acted, since, step);
        assert.ok(
          farthest === null || farthest < 0.05,
          `${String(farthest)}, ${doingAt(acted, since)} at ${String(since)} of ${String(night)}`,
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
