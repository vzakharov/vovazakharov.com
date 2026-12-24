import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shortTurn } from '@/cube/shared/lib/turn';
import { themeOf } from '@/cube/entities/theme';
import {
  decodeAddress,
  planted,
  roomAt,
  roomKey,
  settingOf,
  UNALTERED,
} from '@/cube/entities/world';
import { findIn } from '@/cube/features/decor';
import {
  mannequinFeet,
  mannequinIn,
  SHOWER_FLOOR,
  showerIn,
} from '@/cube/features/happenings';

import { beingsOf, type Lit, sensed } from '@/cube-backend/features/beings';

import { openable, roomsAt } from './address';
import { litFrom } from './fire-run';
import { searched } from './search';

const NOW = Date.UTC(2026, 11, 24, 12);
const senses = sensed(showerIn, SHOWER_FLOOR);

/** A small generator, so that a search can be made again. */
function chances(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

/** A search on a clock that moves by a millisecond each time it is read, so it goes the same on any machine. */
async function looked(passed: readonly string[] = [], lastsMs = 900_000) {
  let now = NOW;
  const fits = searched({
    senses,
    passed: new Set(await roomsAt(passed)),
    until: NOW + lastsMs,
    random: chances(1),
    clock: () => (now += 1),
  });
  return openable(fits);
}

const nothing = (): void => undefined;

/**
 * What a player who sees `lit` wherever it goes sees of it from `at`, seconds
 * since the epoch, ten times a second: the floors it is on, in order, and the
 * seconds to the second of them and to the water.
 */
function watched(lit: Lit, at: number) {
  const floors = [lit.room.n];
  let portal = Number.NaN;
  let water = Number.NaN;
  let now = 1000 * at;
  const beings = beingsOf({
    senses,
    rows: { all: () => [], put: nothing, drop: nothing },
    show: ({ pose, being }) => {
      if (pose === null || being === undefined) return;
      const { n } = roomAt(pose.room);
      const seconds = now / 1000 - at;
      if (n !== floors.at(-1)) {
        floors.push(n);
        if (floors.length === 2) portal = seconds;
      }
      if (being.state === 'doused') water = seconds;
    },
    seen: () => true,
    watched: () => true,
    bodyOf: () => null,
    isOwn: () => false,
    burnsUntil: () => 0,
    kill: nothing,
    owes: nothing,
    settle: nothing,
  });
  beings.ignite(lit, now);
  while (Number.isNaN(water) && now < 1000 * (at + 300)) {
    beings.tick(now);
    now += 100;
  }
  return { floors, portal, water: water - portal };
}

const found = await looked();
assert.ok(found, 'a room is found');
const { room, as, matches, from, to, run, address } = found;
const setting = settingOf(senses.walls, senses.looks, room, null);
const standing = (at: number) =>
  mannequinIn(setting, room.n, at, UNALTERED.mannequins);

describe('searched', () => {
  it('returns a room with the find it names', () => {
    const find = findIn(setting, themeOf(room.n).decor);
    assert.equal(find?.as, as);
    assert.equal(find.matches, matches);
  });

  it('returns a room a mannequin stands in for as long as it may be lit', () => {
    assert.ok(to > from);
    const plan = standing(from);
    assert.ok(plan);
    assert.equal(standing(to)?.beat, plan.beat);
  });

  it('promises the run the beings make, whenever in that time it is lit', () => {
    const plan = standing(from);
    assert.ok(plan);
    const lit = litFrom({ room, plan }, senses);
    const first = watched(lit, from);
    assert.deepEqual(first.floors, [room.n, SHOWER_FLOOR]);
    assert.ok(Math.abs(first.portal - run.portal) < 0.2);
    assert.ok(Math.abs(first.water - run.water) < 0.2);
    for (const at of [Math.round((from + to) / 2), to]) {
      const { floors, water } = watched(lit, at);
      assert.deepEqual(floors, [room.n, SHOWER_FLOOR]);
      assert.ok(water > 0);
    }
  });

  it('gives the address of a spot before the find, the mannequin past it', async () => {
    const spot = (await decodeAddress(planted, address))?.at;
    const find = findIn(setting, themeOf(room.n).decor);
    const plan = standing(from);
    assert.ok(spot && find && plan);
    assert.equal(roomKey(spot), roomKey(room));
    const { u: standsU, v: standsV, yaw } = spot;
    const off = ([east, , south]: readonly [number, number, number]) => {
      const [u, v] = [east - standsU, south - standsV];
      return {
        far: Math.hypot(u, v),
        aside: Math.abs(shortTurn(Math.atan2(v, u) - yaw)),
      };
    };
    const [lying, stood] = [off(find.at), off(mannequinFeet(plan.chance))];
    assert.ok(lying.far < 0.2 && lying.aside < 0.45, JSON.stringify(lying));
    assert.ok(stood.aside < Math.PI / 4 + 0.1, JSON.stringify(stood));
  });

  it('passes over the rooms opened before', async () => {
    const other = await looked([address]);
    assert.ok(other);
    assert.notEqual(roomKey(other.room), roomKey(room));
  });

  it('returns null when its time is over', async () => {
    assert.equal(await looked([], 0), null);
  });
});
