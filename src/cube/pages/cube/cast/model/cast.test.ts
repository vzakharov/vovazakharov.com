import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { type Pinned, UNALTERED } from '@/cube/entities/ledger';
import {
  NIGHT,
  nightLasting,
  planted,
  restroomPace,
  restroomTime,
  type Room,
  roomBeyond,
  roomKey,
  whenItSays,
} from '@/cube/entities/world';
import {
  type Creature,
  CREATURES,
  homeOf,
  stayAt,
  staysOf,
  strollIn,
  strollOf,
} from '@/cube/features/creatures';

import { inside, rolled, seconds } from '../../creatures/index.test-only';
import {
  bandsOut,
  creaturesLasting,
  creaturesOut,
  doorsAjar,
  type Heard,
  waterIn,
} from './cast';

/** One night of `creature` out of its own restroom, its stroll found, and what a page is shown of it `since` seconds after dusk. */
async function nightOut(creature: Creature) {
  const hangsIn = homeOf(rolled, creature, () => false);
  const pace = restroomPace(hangsIn, inside(hangsIn).grain);
  const falls = pace.isBackwards ? 24 - NIGHT.falls : NIGHT.falls;
  const fallsAt = whenItSays(pace, falls, { epochMs: Date.UTC(2026, 11, 29) });
  const { night } = restroomTime(pace, { epochMs: fallsAt + 1 });
  const out = { night, hangsIn, nightLasts: nightLasting(pace) };
  const asked = strollOf(creature, out);
  const visits = asked === null ? [] : await strollIn(planted, rolled, asked);
  const { name, pinnedAt } = creature;
  const hung = { pinnedAt, creature: name };
  const nowWith = (pinned: Partial<Pinned> | null) => {
    const drawings = new Map(
      pinned === null ? [] : [[roomKey(hangsIn), { ...hung, ...pinned }]],
    );
    return (since: number) => ({
      world: { ...UNALTERED, drawings },
      epochMs: fallsAt + 1000 * since,
      strolled: () => visits,
    });
  };
  return {
    lasts: out.nightLasts,
    stays: staysOf(creature, out, visits),
    nowWith,
    now: nowWith({}),
  };
}

/** How many times `cue` sounds in `room` among what is `heard`. */
const timesHeard = (heard: Heard[], cue: string, room: Room): number =>
  new Set(
    heard
      .filter((one) => one.cue === cue && roomKey(one.room) === roomKey(room))
      .map(({ sinceEpoch }) => sinceEpoch),
  ).size;

const known = { settingOf: inside };

await Promise.all(
  CREATURES.map(async (creature) => {
    const { lasts, stays, nowWith, now } = await nightOut(creature);
    // A little off any round part of the night, dusk and dawn among them.
    const instants = seconds(-0.049 * lasts, 1.05 * lasts, lasts / 400);

    await describe(creature.name, async () => {
      await it('is as if it never was all night while its drawing is hidden', () => {
        const [hidden, never] = [nowWith({ fate: 'hidden' }), nowWith(null)];
        for (const since of instants) {
          assert.deepEqual(
            creaturesOut(known, hidden(since)),
            creaturesOut(known, never(since)),
          );
          const { room } = stayAt(stays, since);
          assert.equal(waterIn(room, inside, hidden(since)), 0);
        }
      });

      await it('is out by night, alike however often it is asked, and gone by day', () => {
        for (const since of instants) {
          const seen = creaturesOut(known, now(since));
          assert.deepEqual(seen, creaturesOut(known, now(since)));
          if (since < 0 || since > lasts) {
            assert.deepEqual(seen, { quads: [], heard: [], flooded: null });
          }
        }
        const { quads } = creaturesOut(known, now(lasts / 2));
        assert.ok(quads.length > 0);
      });

      await it('shows nothing that is nowhere', () => {
        for (const since of instants) {
          for (const { corners } of creaturesOut(known, now(since)).quads) {
            assert.ok(corners.flat().every((part) => Number.isFinite(part)));
          }
        }
      });

      await it('is met in every room of its stroll, and heard in the one it is in', () => {
        for (const { room, from, to } of stays) {
          const { quads } = creaturesOut(known, now((from + to) / 2));
          assert.ok(quads.some((quad) => roomKey(quad.room) === roomKey(room)));
        }
      });

      await it('has music on all night or never, wherever it goes, on its own floor alone', () => {
        const [home] = stays;
        assert.ok(home);
        const below = { ...home.room, n: home.room.n + 1 };
        const isDanced = creature.name === 'dancing-one';
        for (const since of instants) {
          const bands = bandsOut(home.room, now(since));
          const isNight = since >= 0 && since < lasts;
          assert.equal(bands.length, isDanced && isNight ? 1 : 0);
          for (const { room, second, songs } of bands) {
            assert.deepEqual(room, stayAt(stays, second).room);
            assert.ok(
              songs.some(({ from, to }) => second >= from && second <= to),
            );
          }
          assert.deepEqual(bandsOut(below, now(since)), []);
        }
      });

      const doors = stays.filter(({ leaves }) => leaves?.hasLeaf === true);
      await it('opens every door it goes through and lets it fall to, which creaks and thuds once', () => {
        for (const { room, leaves, to } of doors) {
          assert.ok(leaves);
          const passing = seconds(to - 12, to + 24, 0.25);
          const heard = passing.flatMap(
            (since) => creaturesOut(known, now(since)).heard,
          );
          assert.equal(timesHeard(heard, 'creak', room), 1);
          assert.ok(timesHeard(heard, 'thud', roomBeyond(leaves)) >= 1);
          assert.ok(doorsAjar(now(to)).some(({ angle }) => angle > 1.5));
          for (const since of [to - 12, to + 24]) {
            const swinging = doorsAjar(now(since));
            assert.ok(
              swinging.every((door) => roomKey(door) !== roomKey(leaves)),
            );
          }
        }
      });
    });
  }),
);

const LONG_AT = new Set(['cat-in-a-mug', 'nobody-in-it']);

await describe('what a creature is long at', async () => {
  await Promise.all(
    CREATURES.filter(({ name }) => LONG_AT.has(name)).map(async (creature) => {
      const { lasts, stays, now } = await nightOut(creature);

      await it(`is told of ahead of its time, alike until it is over, and only near: ${creature.name}`, () => {
        const told = new Map<string, Set<string>>();
        for (const since of seconds(0, lasts, 2)) {
          const { room } = stayAt(stays, since);
          for (const sound of creaturesLasting(room, inside, now(since))) {
            const { id, cue, sinceEpoch, seconds: goesOn, source } = sound;
            // Water runs where it does, and a voice goes about with whoever has it.
            const where = cue === 'voice' ? null : source;
            const at = JSON.stringify([sinceEpoch, goesOn, where]);
            told.set(id, (told.get(id) ?? new Set()).add(at));
            const until = sinceEpoch - now(since).epochMs / 1000;
            assert.ok(until <= 8.1 && until >= -goesOn - 0.1);
          }
          const upstairs = { ...room, n: room.n + 1 };
          const heard = creaturesLasting(upstairs, inside, now(since));
          assert.equal(heard.length, 0);
        }
        assert.ok(told.size > 0);
        for (const [id, tellings] of told) assert.equal(tellings.size, 1, id);
      });
    }),
  );
});

await describe('the water a creature lets stand', async () => {
  const fish = CREATURES.find(({ name }) => name === 'fish-in-shoes');
  assert.ok(fish);
  const { lasts, stays, now } = await nightOut(fish);

  await it('is as deep to wade in as it is seen to be, and in the one room it is in', () => {
    let deepest = 0;
    for (const since of seconds(0, lasts, 5)) {
      const { room } = stayAt(stays, since);
      const deep = waterIn(room, inside, now(since));
      const { flooded } = creaturesOut(known, now(since));
      assert.equal(flooded?.waterline ?? 0, deep);
      assert.equal(waterIn({ ...room, x: room.x + 1n }, inside, now(since)), 0);
      deepest = Math.max(deepest, deep);
    }
    assert.ok(deepest > EYE_HEIGHT);
  });
});
