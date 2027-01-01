import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import type { Quad } from '@/cube/entities/world';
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
import { trudging } from '../../acts';
import { goneIn } from '../../climb';
import { BOTH_LEGS } from '../../figure';
import { fishsNight, stretchAt } from '../../night';
import { fishInShoes } from './fish-in-shoes';
import { fishsFlood } from './flooding';

const nights = (await nightsOut('fish-in-shoes', 8)).map(
  (night): Acted => ({
    act: fishInShoes,
    night,
    // It is all of paper, and what it spills is not.
    isBody: ({ surface }) => surface === 'paper',
  }),
);

/** What it is doing, and how it gets about, so far into a night. */
function doingAt({ night: out }: Acted, since: number) {
  const { creature, night, stays, inside } = out;
  const whole = fishsNight(creature, night, stays);
  const stay = stayAt(stays, since);
  const setting = inside(stay.room);
  const stretch = stretchAt(
    whole.roundOf(stay, setting),
    Math.max(since, creature.climbTakes),
  );
  return {
    stretch,
    gone: goneIn(whole, stay, setting, creature.climbTakes),
  };
}

await describe('the fish in shoes', async () => {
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

  await it('walks and swims clear of all there is in the rooms', () => {
    let frames = 0;
    const ran: string[] = [];
    for (const [nth, acted] of nights.entries()) {
      const { night, nightLasts } = acted.night;
      const instants = seconds(27 + nth / 3, nightLasts - 27, 26.3);
      frames += instants.length;
      for (const { since } of runsInto(acted, instants)) {
        const { does } = doingAt(acted, since).stretch;
        ran.push(`${does} at ${String(since)} of ${String(night)}`);
      }
    }
    // It may graze something, as anybody does.
    assert.ok(ran.length <= frames / 100, ran.join(', '));
  });

  await it('moves without a jump, over a threshold too', () => {
    const step = 0.05;
    for (const acted of nights.slice(0, 3)) {
      const { night, nightLasts, stays } = acted.night;
      const thresholds = stays.slice(1).map(({ from }) => from - step / 2);
      for (const since of [
        ...seconds(0.5, 43, 0.61),
        ...seconds(43, nightLasts - 43, 11.37),
        ...seconds(nightLasts - 43, nightLasts - 1, 0.61),
        ...thresholds,
      ]) {
        const farthest = jumped(acted, since, step);
        assert.ok(
          farthest === null || farthest < 0.05,
          `${String(farthest)} at ${String(since)} of ${String(night)}`,
        );
      }
    }
  });

  await it('keeps a shoe where it put it down for as long as that is on the floor', () => {
    for (const acted of nights.slice(0, 3)) {
      const { creature, nightLasts } = acted.night;
      const { climbTakes } = creature;
      for (const since of seconds(climbTakes, nightLasts - climbTakes, 1.7)) {
        const { stretch, gone } = doingAt(acted, since);
        if (stretch.does !== 'walk' || since + 0.1 > stretch.to) continue;
        const [now, next] = [since, since + 0.1].map((t) => trudging(gone, t));
        assert.ok(now && next);
        const slides = BOTH_LEGS.map((leg) => {
          const [a, b] = [now.feet[leg].at, next.feet[leg].at];
          return Math.hypot(b[0] - a[0], b[2] - a[2]);
        });
        assert.ok(
          Math.min(...slides) < 1e-3,
          `${String(since)}: ${slides.join(', ')}`,
        );
      }
    }
  });

  await it('has all its water back in its shoes whenever it goes from room to room', () => {
    for (const { night } of nights) {
      let deepest = 0;
      const { nightLasts, stays } = night;
      for (const since of seconds(0, nightLasts, 3)) {
        deepest = Math.max(
          deepest,
          fishsFlood(night.sceneAt(since))?.waterline ?? 0,
        );
      }
      assert.ok(deepest > 0.3 && deepest < CEILING_HEIGHT);
      for (const { from, to } of stays) {
        for (const since of [from, from + 2, to - 2]) {
          assert.equal(fishsFlood(night.sceneAt(since)), null, String(since));
        }
      }
    }
  });

  await it('leaves its wet footprints behind it, which dry', () => {
    const [acted] = nights;
    assert.ok(acted);
    const { night } = acted;
    const [, second] = night.stays;
    assert.ok(second);
    const printsAt = (since: number): readonly Quad[] =>
      fishInShoes(night.sceneAt(since)).quads.filter(
        (quad) => !acted.isBody(quad) && quad.room === second.room,
      );
    assert.deepEqual(printsAt(second.from - 5), []);
    const prints = printsAt(second.to + 1);
    assert.ok(prints.length > 0);
    // One that faces the floor is seen by nobody.
    for (const { normal } of prints) assert.ok(normal[1] > 0.999);
    assert.deepEqual(printsAt(second.to + 90), []);
  });

  await it('names the same second on every frame of a sound', () => {
    const [acted] = nights;
    assert.ok(acted);
    assert.ok(soundsOnce(acted, seconds(0, 260, 0.23)) > 12);
  });
});
