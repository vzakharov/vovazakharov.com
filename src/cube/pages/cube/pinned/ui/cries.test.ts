import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as pause } from 'node:timers/promises';

import type { Pose } from '@/cube/entities/world';

import type { Cry } from '../lib/cry';
import { criesHeard } from './cries';

const RATE = 8000;
const ROOM = { n: 4, x: 1n, y: 1n };
const SECONDS = 0.5;

/** An ear in the drawing's room, `away` of its sides from it. */
const earAt = (away: number): Pose => {
  const at = { ...ROOM, u: 0.05 + away, v: 0.5 };
  return { ...at, eyeAbove: 0.3, yaw: 0, elevation: 0, scale: 1 };
};

const cryAt = (sinceEpoch: number): Cry => ({
  cue: 'cry',
  room: ROOM,
  source: [0.05, 0.3, 0.5],
  loudness: 0.5,
  sinceEpoch,
  seconds: SECONDS,
  voice: 7,
});

const nothing = (): void => {
  // Not heard of here.
};

/** Cries, and what is played of them, how loud it is kept, and how often one is let go. */
function listening() {
  const played: Array<{ long: number; into: number | undefined }> = [];
  const levels: number[] = [];
  const dulled: number[] = [];
  const cut: number[] = [];
  const cries = criesHeard(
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
  return { cries, played, levels, dulled, cut };
}

await test('a cry is made ahead of its time, and begun once at it', async () => {
  const { cries, played, cut } = listening();
  cries.hear([cryAt(100)], earAt(0.2), 98);
  await pause(100);
  cries.hear([cryAt(100)], earAt(0.2), 99.9);
  assert.deepEqual(played, []);
  for (const now of [100, 100.1, 100.4]) {
    cries.hear([cryAt(100)], earAt(0.2), now);
  }
  assert.deepEqual(played, [{ long: SECONDS * RATE, into: 0 }]);
  assert.deepEqual(cut, []);
  cries.hear([], earAt(0.2), 101);
  assert.equal(cut.length, 1);
});

await test('one first told of midway is heard from there', async () => {
  const { cries, played } = listening();
  cries.hear([cryAt(100)], earAt(0.2), 100.1);
  await pause(100);
  cries.hear([cryAt(100)], earAt(0.2), 100.25);
  assert.deepEqual(played, [{ long: SECONDS * RATE, into: 0.25 }]);
  cries.stop();
});

await test('it follows the ear, told of again or not', async () => {
  const { cries, levels, dulled } = listening();
  cries.hear([cryAt(100)], earAt(0.2), 98);
  await pause(100);
  cries.hear([cryAt(100)], earAt(0.2), 100);
  cries.hear([], earAt(0.8), 100.2);
  const [near = 0, far = 0] = levels;
  assert.ok(near > far && far > 0, `${String(near)} ${String(far)}`);
  // However near the ear, the voice comes through paper.
  assert.ok(Math.max(...dulled) < 1000, String(dulled));
});

await test('none is heard of another floor, nor once the ears are stopped', async () => {
  const { cries, played, cut } = listening();
  cries.hear([cryAt(100)], { ...earAt(0.2), n: 5 }, 98);
  await pause(100);
  cries.hear([], earAt(0.2), 100);
  assert.deepEqual(played, []);
  cries.hear([cryAt(200)], earAt(0.2), 198);
  await pause(100);
  cries.hear([], earAt(0.2), 200);
  cries.stop();
  assert.equal(cut.length, 1);
  cries.hear([], earAt(0.2), 200.1);
  assert.equal(played.length, 1);
});
