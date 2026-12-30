import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { roomKey } from '@/cube/entities/world';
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
import { dancersNight } from '../../night';
import type { NumberName } from '../../numbers';
import { dancingOne } from './dancing-one';

const nights = (await nightsOut('dancing-one', 8)).map(
  (night): Acted => ({ act: dancingOne, night, isBody: () => true }),
);

/** The night of an act as it is danced, and what is danced in each of its rooms. */
function dancedIn({ night: { creature, night, stays, inside } }: Acted) {
  const danced = dancersNight(creature, night, stays);
  const numbers = stays.map((stay) =>
    danced
      .roundOf(stay, inside(stay.room))
      .bill.flatMap((part): NumberName[] =>
        part.does === 'number' ? [part.danced.name] : [],
      ),
  );
  return { ...danced, numbers };
}

await describe('the dancing one', async () => {
  await it('climbs out line by line, none of it out while it is on the paper', () => {
    for (const acted of nights) climbsLineByLine(acted);
  });

  await it('is in the room it is said to be in, the big one some steps behind, on the floor and under the ceiling', () => {
    for (const acted of nights) {
      const { nightLasts, stays } = acted.night;
      const { lags } = dancedIn(acted);
      for (const since of seconds(3, nightLasts - 3, 19.7)) {
        const rooms = new Set(
          [since, since - lags].map((at) => roomKey(stayAt(stays, at).room)),
        );
        const body = bodyAt(acted, since);
        assert.ok(body.length > 0);
        for (const { room, corners } of body) {
          assert.ok(rooms.has(roomKey(room)));
          for (const [, up] of corners) {
            assert.ok(up > -0.004 && up < CEILING_HEIGHT, String(since));
          }
        }
      }
    }
  });

  await it('gets by whatever there is in the rooms, whatever restroom it is out of', () => {
    let frames = 0;
    const ran: string[] = [];
    for (const [nth, acted] of nights.entries()) {
      const instants = seconds(3 + nth / 3, acted.night.nightLasts - 3, 47.3);
      frames += instants.length;
      for (const { since } of runsInto(acted, instants)) {
        ran.push(`${String(since)} of ${String(acted.night.night)}`);
      }
    }
    // It may graze a stall's door that stands open, as anybody does.
    assert.ok(ran.length <= frames / 100, ran.join(', '));
  });

  await it('moves without a jump, over a threshold too', () => {
    const step = 0.02;
    for (const acted of nights.slice(0, 3)) {
      const { night, nightLasts, stays } = acted.night;
      const { lags } = dancedIn(acted);
      const thresholds = stays
        .slice(1)
        .flatMap(({ from }) => [from - step / 2, from + lags - step / 2]);
      for (const since of [
        ...seconds(3.1, 48, 0.37),
        ...seconds(48, nightLasts - 1, 7.37),
        ...thresholds,
      ]) {
        const farthest = jumped(acted, since, step);
        assert.ok(
          farthest === null || farthest < 0.03,
          `${String(farthest)} at ${String(since)} of ${String(night)}`,
        );
      }
    }
  });

  await it('steps, knocks and claps on the beat of whatever is playing', () => {
    for (const acted of nights.slice(0, 4)) {
      const { night, act } = acted;
      const { beats } = dancedIn(acted);
      const { climbTakes } = night.creature;
      let heard = 0;
      for (const since of seconds(
        climbTakes + 2,
        night.nightLasts - climbTakes,
        1.93,
      )) {
        const scene = night.sceneAt(since);
        for (const { cue, sinceEpoch } of act(scene).sounds) {
          if (cue !== 'knock') continue;
          const at = beats.at(since + sinceEpoch - scene.epochMs / 1000);
          const off = Math.abs(2 * at - Math.round(2 * at)) / 2;
          assert.ok(off < 0.03, `${String(at)} at ${String(since)}`);
          heard += 1;
        }
      }
      assert.ok(heard > 100, String(heard));
    }
  });

  await it('knocks at a stall first of all, dances as one no more than once a night, and nothing twice running', () => {
    for (const acted of nights) {
      const { numbers } = dancedIn(acted);
      assert.equal(numbers[0]?.[0], 'shutIn');
      const all = numbers.flat();
      assert.equal(all.filter((name) => name === 'asOne').length, 1);
      for (const [nth, name] of all.entries()) {
        assert.notEqual(name, all[nth + 1]);
      }
      for (const [nth, { isErrand }] of acted.night.stays.entries()) {
        assert.equal((numbers[nth] ?? []).length > 0, isErrand);
      }
    }
  });

  await it('dances another programme every night', () => {
    const programmes = nights.map((acted) => dancedIn(acted).numbers.join(' '));
    assert.equal(new Set(programmes).size, programmes.length);
  });

  await it('names the same second on every frame of a sound', () => {
    const [acted] = nights;
    assert.ok(acted);
    assert.ok(soundsOnce(acted, seconds(0, 200, 0.23)) > 100);
  });
});
