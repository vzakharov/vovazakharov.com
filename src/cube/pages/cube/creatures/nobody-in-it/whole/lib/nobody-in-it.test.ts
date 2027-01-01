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
      keepsToItsRoom(acted, { every: 23.7, sinks: 0.0025 });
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
    for (const acted of nights.slice(0, 3)) {
      const { nightLasts } = acted.night;
      const instants = [
        ...seconds(0.5, 58, 0.37),
        ...seconds(58, nightLasts - 1, 7.37),
      ];
      movesSmoothly(acted, instants, { step: 0.05, most: 0.05 });
    }
  });

  await it('names the same second on every frame of a sound', () => {
    const [acted] = nights;
    assert.ok(acted);
    assert.ok(soundsOnce(acted, seconds(0, 260, 0.23)) > 12);
  });
});
