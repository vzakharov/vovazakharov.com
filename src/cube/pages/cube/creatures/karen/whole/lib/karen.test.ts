import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT, WALL_HALF } from '@/cube/shared/lib/room-shape';
import { type Quad, roomKey } from '@/cube/entities/world';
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
import { HER_INK } from '../../figure/index.test-only';
import { karensNight } from '../../night';
import { KICK_LANDS } from '../../temper';
import { karen } from './karen';

const isTick = ({ paint }: Quad): boolean => paint === HER_INK.tickLeft.paint;

const nights = (await nightsOut('karen', 8)).map(
  (night): Acted => ({
    act: karen,
    night,
    isBody: (quad) => !isTick(quad),
  }),
);

/** What she does in each room of a night. */
function roundsOf({ night: { creature, night, stays, inside } }: Acted) {
  const { roundOf } = karensNight(creature, night, stays);
  return stays.map((stay) => ({
    stay,
    round: roundOf(stay, inside(stay.room)),
  }));
}

const ticksAt = ({ act, night }: Acted, since: number): Quad[] =>
  act(night.sceneAt(since)).quads.filter((quad) => isTick(quad));

await describe('Karen', async () => {
  await it('climbs out line by line, none of it out while it is on the paper', () => {
    for (const acted of nights) climbsLineByLine(acted);
  });

  await it('goes back into her paper the last line first, and is all in it by dawn', () => {
    for (const acted of nights.slice(0, 3)) {
      const { creature, nightLasts } = acted.night;
      const lines = [...new Set(Object.values(creature.leaves))].toSorted(
        (a, b) => b - a,
      );
      let faces = Infinity;
      for (const at of lines) {
        const now = bodyAt(acted, nightLasts - at + 0.01).length;
        assert.ok(now < faces, `nothing is in by ${String(at)}`);
        faces = now;
      }
      assert.equal(faces, 0);
    }
  });

  await it('is in the room she is said to be in, on the floor and under the ceiling', () => {
    for (const acted of nights) {
      const { nightLasts, stays } = acted.night;
      for (const since of seconds(3, nightLasts - 3, 61.7)) {
        const here = roomKey(stayAt(stays, since).room);
        const body = bodyAt(acted, since);
        assert.ok(body.length > 0);
        for (const { room, corners } of body) {
          assert.equal(roomKey(room), here);
          for (const [, up] of corners) {
            assert.ok(
              up > -0.004 && up < CEILING_HEIGHT,
              `${String(up)} at ${String(since)}`,
            );
          }
        }
      }
    }
  });

  await it('gets by whatever there is in the rooms, whatever restroom she is out of', () => {
    let frames = 0;
    const ran: string[] = [];
    for (const [nth, acted] of nights.entries()) {
      const instants = seconds(3 + nth / 3, acted.night.nightLasts - 3, 47.3);
      frames += instants.length;
      for (const { since } of runsInto(acted, instants)) {
        ran.push(`${String(since)} of ${String(acted.night.night)}`);
      }
    }
    // She may graze a stall's door that stands open, as anybody does.
    assert.ok(ran.length <= frames / 100, `${frames}: ${ran.join(', ')}`);
  });

  await it('waits with no part of her in a wall in the rooms she came to for something', () => {
    for (const acted of nights) {
      const { night, inside } = acted.night;
      const rounds = roundsOf(acted).filter(({ stay }) => stay.isErrand);
      for (const { stay, round } of rounds) {
        const [east, south, west, north] = inside(stay.room).closed;
        for (const { from, to } of round.filter(({ does }) => does === 'wait'))
          for (const { corners } of bodyAt(acted, (from + to) / 2))
            for (const [u, , v] of corners) {
              const off = Math.min(
                east ? 1 - u : 1,
                south ? 1 - v : 1,
                west ? u : 1,
                north ? v : 1,
              );
              assert.ok(
                off > WALL_HALF - 0.002,
                `${String(off)} at ${String(from)} of ${String(night)}`,
              );
            }
      }
    }
  });

  await it('moves without a jump, over a threshold too', () => {
    const step = 0.01;
    for (const acted of nights.slice(0, 2)) {
      const { night, nightLasts, stays } = acted.night;
      const between = roundsOf(acted).flatMap(({ round }) =>
        round.map(({ from }) => from - step / 2),
      );
      const thresholds = stays.slice(1).map(({ from }) => from - step / 2);
      for (const since of [
        ...seconds(1.6, 26, 0.23),
        ...seconds(26, nightLasts - 26, 14.9),
        ...seconds(nightLasts - 26, nightLasts - 1.6, 0.23),
        ...between,
        ...thresholds,
      ]) {
        const farthest = jumped(acted, since, step);
        assert.ok(
          farthest === null || farthest < 0.035,
          `${String(farthest)} at ${String(since)} of ${String(night)}`,
        );
      }
    }
  });

  await it('leaves a tick where she kicked as she kicks it, and until dawn', () => {
    for (const acted of nights.slice(0, 3)) {
      const { nightLasts } = acted.night;
      const kicks = roundsOf(acted)
        .flatMap(({ round }) => round)
        .filter(({ does }) => does === 'kick');
      assert.ok(kicks.length > 10, String(kicks.length));
      let ticked = 0;
      for (const { from } of kicks) {
        assert.equal(ticksAt(acted, from + KICK_LANDS - 0.01).length, ticked);
        const now = ticksAt(acted, from + KICK_LANDS + 0.01).length;
        assert.ok(now > ticked);
        ticked = now;
      }
      assert.equal(ticksAt(acted, nightLasts - 0.5).length, ticked);
    }
  });

  await it('never puts one tick on another while she is in a room', () => {
    for (const { round } of nights.flatMap((acted) => roundsOf(acted))) {
      const ticks = round.flatMap((one) =>
        one.does === 'kick'
          ? [[one.stands.u, one.stands.v, one.stands.yaw, one.hitsAt].join(',')]
          : [],
      );
      assert.equal(new Set(ticks).size, ticks.length);
    }
  });

  await it('is kept waiting in every room, and for ever less long by what she came for', () => {
    for (const acted of nights) {
      const rounds = roundsOf(acted);
      const waits = rounds.map(({ round }) =>
        round.filter(({ does }) => does === 'wait'),
      );
      const idle = waits.filter(({ length }) => length === 0).length;
      assert.ok(idle <= rounds.length / 20, `${idle} of ${rounds.length}`);
      const [first = 0, last = 0] = [rounds[0], rounds.at(-1)].map((each) => {
        const long = (each?.round ?? [])
          .filter(({ does }) => does === 'wait')
          .map(({ from, to }) => to - from);
        return long.reduce((sum, one) => sum + one, 0) / long.length;
      });
      assert.ok(last < first, `${first} then ${last}`);
    }
  });

  await it('kicks one thing after another in the rooms she came to for something, and never waits for long', () => {
    let errands = 0;
    let idle = 0;
    for (const acted of nights) {
      for (const { stay, round } of roundsOf(acted)) {
        for (const { from, to, does } of round) {
          assert.ok(does === 'walk' || to - from < 40, `${to - from} s`);
        }
        if (!stay.isErrand) continue;
        errands += 1;
        const kicks = round.filter(({ does }) => does === 'kick').length;
        // There are rooms with nothing in them that a foot could be put to.
        idle += Number(kicks < 2);
      }
    }
    assert.ok(idle <= errands / 6, `${idle} of ${errands}`);
  });

  await it('names the same second on every frame of a sound', () => {
    const [acted] = nights;
    assert.ok(acted);
    assert.ok(soundsOnce(acted, seconds(0, 200, 0.23)) > 100);
  });
});
