import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as pause } from 'node:timers/promises';

import type { InRoomOf, Pose } from '@/cube/entities/world';
import type { Lasting } from '@/cube/features/happenings';
import { cryOf } from '@/cube/features/voice';

import { lastingHeard } from './lasting';

const RATE = 8000;
const ROOM = { n: 4, x: 1n, y: 1n };
const SECONDS = 0.5;

/** An ear in the drawing's room, `away` of its sides from it. */
const earAt = (away: number): Pose => {
  const at = { ...ROOM, u: 0.05 + away, v: 0.5 };
  return { ...at, eyeAbove: 0.3, yaw: 0, elevation: 0, scale: 1 };
};

/** A cry through paper, its source as far along the room as `u`. */
const cryAt = (sinceEpoch: number, u = 0.05): Lasting<'cry'> & InRoomOf => ({
  id: 'somebody',
  cue: 'cry',
  room: ROOM,
  source: [u, 0.3, 0.5],
  loudness: 0.5,
  sinceEpoch,
  seconds: SECONDS,
  made: (rate) => cryOf(null)(7, SECONDS, rate),
  muffledAt: 800,
});

const nothing = (): void => {
  // Not heard of here.
};

/** Lasting sounds, and what is played of them, how loud it is kept, and how often one is let go. */
function listening() {
  const played: Array<{ long: number; into: number | undefined }> = [];
  const levels: number[] = [];
  const dulled: number[] = [];
  const cut: number[] = [];
  const lasting = lastingHeard(
    {
      hush: nothing,
      follow: () => ({
        place: ({ levels: each, dulledAt }) => {
          levels.push(...Object.values<number>(each));
          dulled.push(dulledAt);
        },
        play: (_, { samples }, begins) => {
          played.push({ long: samples.length, into: begins?.into });
          return nothing;
        },
        letGo: (tail) => {
          cut.push(tail);
        },
      }),
    },
    RATE,
  );
  return { lasting, played, levels, dulled, cut };
}

await test('a sound is made ahead of its time, and begun once at it', async () => {
  const { lasting, played, cut } = listening();
  lasting.hear([cryAt(100)], earAt(0.2), 98);
  await pause(100);
  lasting.hear([cryAt(100)], earAt(0.2), 99.9);
  assert.deepEqual(played, []);
  for (const now of [100, 100.1, 100.4]) {
    lasting.hear([cryAt(100)], earAt(0.2), now);
  }
  assert.deepEqual(played, [{ long: SECONDS * RATE, into: 0 }]);
  assert.deepEqual(cut, []);
  lasting.hear([], earAt(0.2), 101);
  assert.equal(cut.length, 1);
});

await test('one first told of midway is heard from there', async () => {
  const { lasting, played } = listening();
  lasting.hear([cryAt(100)], earAt(0.2), 100.1);
  await pause(100);
  lasting.hear([cryAt(100)], earAt(0.2), 100.25);
  assert.deepEqual(played, [{ long: SECONDS * RATE, into: 0.25 }]);
  lasting.stop();
});

await test('it follows the ear, told of again or not', async () => {
  const { lasting, levels, dulled } = listening();
  lasting.hear([cryAt(100)], earAt(0.2), 98);
  await pause(100);
  lasting.hear([cryAt(100)], earAt(0.2), 100);
  lasting.hear([], earAt(0.8), 100.2);
  const [near = 0, far = 0] = levels;
  assert.ok(near > far && far > 0, `${String(near)} ${String(far)}`);
  // However near the ear, the voice comes through paper.
  assert.ok(Math.max(...dulled) < 1000, String(dulled));
});

await test('it comes from where it was last told to be', async () => {
  const { lasting, played, levels } = listening();
  lasting.hear([cryAt(100)], earAt(0), 98);
  await pause(100);
  lasting.hear([cryAt(100)], earAt(0), 100);
  lasting.hear([cryAt(100, 0.9)], earAt(0), 100.2);
  const [near = 0, far = 0] = levels;
  assert.ok(near > far && far > 0, `${String(near)} ${String(far)}`);
  assert.equal(played.length, 1);
});

await test('none is heard of another floor, nor once the ears are stopped', async () => {
  const { lasting, played, cut } = listening();
  lasting.hear([cryAt(100)], { ...earAt(0.2), n: 5 }, 98);
  await pause(100);
  lasting.hear([], earAt(0.2), 100);
  assert.deepEqual(played, []);
  lasting.hear([cryAt(200)], earAt(0.2), 198);
  await pause(100);
  lasting.hear([], earAt(0.2), 200);
  lasting.stop();
  assert.equal(cut.length, 1);
  lasting.hear([], earAt(0.2), 200.1);
  assert.equal(played.length, 1);
});
