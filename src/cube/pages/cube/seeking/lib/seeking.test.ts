import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BODY_RADIUS, EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  arrivedOn,
  restroomPace,
  roomAt,
  roomKey,
} from '@/cube/entities/world';
import { CREATURES, stayAt } from '@/cube/features/creatures';
import { nightOut } from '@/cube/features/creatures/index.test-only';
import { groundIn } from '@/cube/features/decor';
import { plantedSetting, plantedTraits } from '@/cube/features/player';

import { beforeDrawing, keepingUp, seeing } from './seeking';

const nights = await Promise.all(
  CREATURES.map(async (creature) => {
    const room = roomAt(creature.restroom);
    const { grain } = plantedTraits.room.at(room);
    const night = await nightOut(creature, restroomPace(room, grain));
    return { ...night, sought: { creature, ...night.home } };
  }),
);

describe('where one stands to see a creature', () => {
  it('is the room it is in, or about to come into', () => {
    for (const { sought, stays, strolled, instantAt } of nights) {
      const standsAt = seeing(sought, strolled);
      const dawn = stays.at(-1)?.to ?? 0;
      // Off whole seconds, on which a threshold may well be crossed.
      for (let since = 0.37; since < dawn - 10; since += 61) {
        const pose = standsAt(instantAt(since).epochMs);
        assert.equal(
          roomKey(pose),
          roomKey(stayAt(stays, since + 4).room),
          `${sought.creature.name} ${String(since)}`,
        );
        assert.equal(standsAt(instantAt(since).epochMs), pose);
      }
    }
  });

  it('is before its drawing by day, and while it climbs out and back in', () => {
    for (const { sought, stays, strolled, instantAt } of nights) {
      const standsAt = seeing(sought, strolled);
      const dawn = stays.at(-1)?.to ?? 0;
      for (const since of [-60, 1, dawn - 5, dawn + 60])
        assert.deepEqual(
          standsAt(instantAt(since).epochMs),
          beforeDrawing(sought.room),
        );
    }
  });

  it('has room to stand there, looking across the room', () => {
    for (const { sought, stays, strolled, instantAt } of nights) {
      const standsAt = seeing(sought, strolled);
      for (const { from, room, isErrand } of stays.slice(1, -1)) {
        if (!isErrand) continue;
        const { u, v, yaw, ...stood } = standsAt(instantAt(from).epochMs);
        assert.equal(roomKey(stood), roomKey(room));
        const { clearAt } = groundIn(plantedSetting(room), {
          tall: EYE_HEIGHT,
        });
        assert.ok(clearAt({ u, v }) >= BODY_RADIUS - 0.005, roomKey(room));
        assert.ok(Math.cos(Math.atan2(0.5 - v, 0.5 - u) - yaw) > 0.99);
      }
    }
  });
});

describe('a walk that seeks a creature', () => {
  it('goes after it from room to room until it is seen, and its own way then', () => {
    for (const { sought, stays, strolled, instantAt } of nights) {
      const [, first, second, third] = stays;
      assert.ok(first && second && third);
      const inThe = ({ from, to }: typeof first) =>
        instantAt((from + to) / 2 - 4).epochMs;
      const trail = keepingUp(sought, strolled);
      const began = trail.from(arrivedOn(1), inThe(first));
      assert.equal(roomKey(began), roomKey(first.room));
      // Whoever is there may turn about before anything is drawn.
      const turned = { ...began, yaw: began.yaw + 1 };
      assert.equal(trail.from(turned, inThe(first)), turned);
      const next = trail.from(turned, inThe(second));
      assert.equal(roomKey(next), roomKey(second.room));
      trail.seen();
      assert.equal(trail.from(next, inThe(third)), next);
    }
  });

  it('stays where it is when it seeks nobody', () => {
    const pose = arrivedOn(3);
    const trail = keepingUp(undefined, () => null);
    assert.equal(trail.from(pose, 0), pose);
  });
});
