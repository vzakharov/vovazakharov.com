import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BODY_RADIUS, EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  decodeAddress,
  maze,
  nightLasting,
  planted,
  restroomsFrom,
  restroomTime,
  roomKey,
} from '@/cube/entities/world';
import {
  CREATURES,
  type StrollAsked,
  strollIn,
  type Visit,
} from '@/cube/features/creatures';
import { groundIn } from '@/cube/features/decor';
import { plantedSetting } from '@/cube/features/player';

import { wakingOf } from '../../waking';
import { meetingNow, stayToSee } from './meeting';

/** An instant to look for nights from: nothing hangs on which. */
const EPOCH = 1_798_600_000_000;
const SECOND = 1000;

/** A creature in some restroom, its next night there, and the stroll it goes for on that, found beforehand as the page's worker does it. */
async function nightOf(nth: number) {
  const creature = CREATURES[nth % CREATURES.length];
  const near = { n: 12 + 9 * nth, x: 40n, y: 25n };
  const [home] = restroomsFrom(maze(planted), near, 1);
  if (creature === undefined || home === undefined) throw new Error('No one');
  const waking = await wakingOf(creature, roomKey(home.room));
  const { pace } = waking;
  const isNight = (epochMs: number): boolean =>
    restroomTime(pace, { epochMs }).throughNight !== null;
  let dusk = EPOCH;
  while (isNight(dusk)) dusk += SECOND;
  while (!isNight(dusk)) dusk += SECOND;

  const sought: StrollAsked[] = [];
  stayToSee(waking, { epochMs: dusk + SECOND }, (asked) => {
    sought.push(asked);
    return null;
  });
  const [asked] = sought;
  assert.ok(asked);
  const visits = await strollIn(planted, maze(planted), asked);
  const strolled = ({ night }: StrollAsked): readonly Visit[] | null =>
    night === asked.night ? visits : null;
  return { waking, dusk, lasts: nightLasting(pace), strolled };
}

const nights = await Promise.all(
  [0, 1, 2, 3, 4, 5].map(async (nth) => nightOf(nth)),
);

/** Whom one is sent to meet on a night, asking every so many seconds of it. */
const metOn = (
  { waking, dusk, lasts, strolled }: (typeof nights)[number],
  every: number,
) =>
  Array.from({ length: Math.floor(lasts / every) }, (_, nth) => {
    const since = (nth + 0.5) * every;
    const at = { epochMs: dusk + since * SECOND };
    const found = stayToSee(waking, at, strolled);
    return found === null ? [] : [{ ...found, waking, strolled, since, at }];
  }).flat();

describe('where to meet a creature', () => {
  it('is by its sheet by day, as it climbs out, and as it climbs back in', () => {
    for (const { waking, dusk, lasts, strolled } of nights) {
      for (const since of [-10, 2, lasts - 2, lasts + 10]) {
        const at = { epochMs: dusk + since * SECOND };
        assert.equal(stayToSee(waking, at, strolled), null, String(since));
      }
    }
  });

  it('is where it still is once one gets there, or goes next', () => {
    const met = nights.flatMap((night) =>
      metOn(night, 20).map((found) => ({ ...found, ...night })),
    );
    assert.ok(met.length > 200, String(met.length));
    for (const { stay, since, thereAt, dusk } of met) {
      assert.ok(stay.to - since > 30);
      assert.ok(Math.abs(thereAt - (dusk + stay.from * SECOND)) < 2 * SECOND);
    }
  });

  it('puts one there with room to stand, looking across the room', async () => {
    const meetings = nights.flatMap((night) => [
      ...new Map(
        metOn(night, 30).map((found) => [found.ofStay, found]),
      ).values(),
    ]);
    assert.ok(meetings.length > 12, String(meetings.length));
    await Promise.all(
      meetings.map(async ({ waking, at, strolled, stay: { room } }) => {
        const meeting = await meetingNow(null, waking, at, strolled);
        assert.ok(meeting);
        assert.equal(await meetingNow(meeting, waking, at, strolled), meeting);
        const { hash } = new URL(meeting.href, 'https://example.com');
        const address = await decodeAddress(planted, hash.slice(1));
        assert.ok(address);
        const { u, v, yaw, ...stood } = address.at;
        assert.equal(roomKey(stood), roomKey(room));
        const { clearAt } = groundIn(plantedSetting(room), {
          tall: EYE_HEIGHT,
        });
        assert.ok(clearAt({ u, v }) >= BODY_RADIUS - 0.005, roomKey(room));
        assert.ok(Math.cos(Math.atan2(0.5 - v, 0.5 - u) - yaw) > 0.99);
      }),
    );
  });
});
