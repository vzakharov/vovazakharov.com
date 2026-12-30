import assert from 'node:assert/strict';
import test from 'node:test';

import { type Pinned, UNALTERED } from '@/cube/entities/ledger';
import {
  maze,
  mazeDoored,
  planted,
  restroomsFrom,
  roomKey,
  settingOf,
  traits,
  whenItSays,
} from '@/cube/entities/world';
import { pinSpotIn, restroomClockIn } from '@/cube/features/decor';
import { awayNote } from '@/cube/features/paper';

import { type SheetHanging, sheetId } from '../../pinned';
import { pinnedAt } from './pinned-board';

const rolled = maze(planted);
const [found] = restroomsFrom(rolled, { n: 10, x: 40n, y: 40n }, 1);
if (found === undefined) throw new Error('No restroom where one was');
const { room } = found;
const key = roomKey(room);
const setting = settingOf(mazeDoored(rolled), traits(planted.seed), room, null);
const [spot, clock] = [pinSpotIn(setting), restroomClockIn(setting)];
if (spot === null || clock === null) throw new Error('Nowhere to pin one');
const PINS = new Map([[key, spot]]);
const CLOCKS = [clock];
const NIGHT = whenItSays(clock.pace, 23, { epochMs: Date.UTC(2026, 0, 1) });

const POSE = {
  ...room,
  u: 0.5,
  v: 0.5,
  eyeAbove: 0.34,
  scale: 1,
  yaw: 0,
  elevation: 0,
};

const paper = () => ({ data: new ArrayBuffer(0), ranges: [] });

/** What hangs in the restroom for `pinned` through five minutes of its night, asked for every 125 ms, and the drawings the world was asked for. */
function nightOf(pinned: Pinned) {
  const asked: string[] = [];
  const hangs: SheetHanging[] = [];
  const hung = pinnedAt(POSE, CLOCKS, PINS, paper);
  const lamps = Array.from({ length: 2400 }, (_, tick) => {
    const { lamps: here } = hung(
      {
        world: { ...UNALTERED, drawings: new Map([[key, pinned]]) },
        epochMs: NIGHT + tick * 125,
        drawingOf: (of) => {
          asked.push(of);
          return [{ kind: 'pencil', ink: 0, points: [350, 500, 400, 500] }];
        },
      },
      (hanging) => {
        hangs.push(...hanging);
        return [];
      },
    );
    return here?.left;
  });
  return { asked, hangs, lamps };
}

await test('a hidden drawing leaves a note, which nothing stirs all night', () => {
  const pinned = { pinnedAt: 7, fate: 'hidden' } as const;
  const { asked, hangs, lamps } = nightOf(pinned);
  assert.deepEqual(asked, []);
  assert.equal(hangs.length, 2400);
  const id = sheetId(key, pinned);
  for (const up of hangs) {
    assert.equal(up.id, id);
    assert.deepEqual(up.sheet, { sheetOf: key, drawing: awayNote(id) });
    assert.deepEqual(up.twitch, { frames: [], shown: null });
  }
  assert.deepEqual(new Set(lamps), new Set([1]));
});

await test('shown again, it is itself, as restless as any', () => {
  const { asked, hangs, lamps } = nightOf({ pinnedAt: 7 });
  assert.equal(asked[0], key);
  assert.notEqual(hangs[0]?.id, sheetId(key, { pinnedAt: 7, fate: 'hidden' }));
  assert.ok(hangs.some(({ twitch }) => twitch.shown !== null));
  assert.ok(lamps.some((left) => left !== undefined && left < 1));
});
