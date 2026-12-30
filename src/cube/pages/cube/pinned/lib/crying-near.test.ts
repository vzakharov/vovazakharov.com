import assert from 'node:assert/strict';
import test from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import type { Pinned } from '@/cube/entities/ledger';
import {
  maze,
  mazeDoored,
  planted,
  restroomsFrom,
  type Room,
  roomKey,
  settingOf,
  traits,
  whenItSays,
} from '@/cube/entities/world';
import { pinSpotIn, restroomClockIn } from '@/cube/features/decor';
import { cryOf } from '@/cube/features/voice';

import { cryingNear } from './crying-near';

const rolled = maze(planted);
const walls = mazeDoored(rolled);
const settingAt = (room: Room) =>
  settingOf(walls, traits(planted.seed), room, null);
const cryBefore = () => cryOf(null);

const [found] = restroomsFrom(rolled, { n: 10, x: 40n, y: 40n }, 1);
if (found === undefined) throw new Error('No restroom where one was');
const { room: ROOM } = found;
const spot = pinSpotIn(settingAt(ROOM));
const clock = restroomClockIn(settingAt(ROOM));
if (spot === null || clock === null) throw new Error('Nowhere to pin one');
const NIGHT = whenItSays(clock.pace, 20, { epochMs: Date.UTC(2026, 0, 1) });

/** A room as many rooms from the restroom as `off`. */
const off = (rooms: number): Room => ({
  ...ROOM,
  x: ROOM.x + BigInt(rooms),
});

/** Every cry an ear in `ear` is told of, asked for every five seconds of the night's first ten minutes, but for what makes it. */
function criesOf(ear: Room, pinned: Pinned) {
  const crying = cryingNear(settingAt, cryBefore);
  const drawings = new Map([[roomKey(ROOM), pinned]]);
  return Array.from({ length: 120 }, (_, nth) =>
    crying(ear, drawings, { epochMs: NIGHT + nth * 5000 }),
  )
    .flat()
    .map((cry) =>
      pick(cry, 'id', 'cue', 'room', 'source', 'sinceEpoch', 'loudness'),
    );
}

await test('a drawing cries by night from where it hangs', () => {
  const cries = criesOf(ROOM, { pinnedAt: 1 });
  assert.ok(cries.length > 40, String(cries.length));
  const { u, v } = spot.at;
  for (const { cue, room, source } of cries) {
    assert.deepEqual([cue, room, source], ['cry', ROOM, [u, spot.hungAt, v]]);
  }
});

await test('it is told of alike in every room it is heard in, and in none farther off', () => {
  const inside = criesOf(ROOM, { pinnedAt: 1 });
  for (const rooms of [1, 3, 5, -5]) {
    assert.deepEqual(criesOf(off(rooms), { pinnedAt: 1 }), inside);
  }
  assert.deepEqual(criesOf(off(6), { pinnedAt: 1 }), []);
});

await test('one taken off the wall is silent', () => {
  assert.deepEqual(criesOf(ROOM, { pinnedAt: 1, fate: 'hidden' }), []);
});

await test('one pinned, or hidden, while the ear stays put is heard, or not, at once', () => {
  const crying = cryingNear(settingAt, cryBefore);
  const nights = Array.from({ length: 24 }, (_, nth) => NIGHT + nth * 5000);
  const heard = (drawings: ReadonlyMap<string, Pinned>): number =>
    nights.flatMap((epochMs) => crying(ROOM, drawings, { epochMs })).length;
  assert.equal(heard(new Map()), 0);
  assert.ok(heard(new Map([[roomKey(ROOM), { pinnedAt: 1 }]])) > 0);
  assert.equal(
    heard(new Map([[roomKey(ROOM), { pinnedAt: 1, fate: 'hidden' }]])),
    0,
  );
});
