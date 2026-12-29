import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import type { Drawing } from '@/cube/shared/backend-protocol';

import { UNSTIRRED } from '../lib/twitch';
import type { SheetLevels, SheetPinned } from './pinned-sheet';
import {
  openSheets,
  type SheetHanging,
  type SheetUp,
} from './twitching-sheets';

const DRAWN: Drawing = [
  { kind: 'ballpoint', ink: 0, points: [100, 100, 500, 900] },
];

const up = (sheetOf: string): SheetUp => ({
  id: `drawing/${sheetOf}/1`,
  sheet: { sheetOf, drawing: DRAWN },
});
const HERE = up('20/3/4');
const THERE = up('20/3/5');

const hangs = (sheet: SheetUp, twitch = UNSTIRRED): SheetHanging => ({
  ...sheet,
  twitch,
  scenery: { data: new ArrayBuffer(0), ranges: [] },
});

/** A store of sheets whose pictures wait for `paint`: what is asked for and not painted yet, in turn, and what was let go of. */
function sheetsBy() {
  const asked: Array<{ sheet: SheetPinned; done: () => void }> = [];
  const closed: SheetPinned[] = [];
  const sheets = openSheets(
    async (sheet) =>
      new Promise<SheetLevels>((resolve) => {
        const level = {
          width: 1,
          height: 1,
          close: () => {
            closed.push(sheet);
          },
        };
        asked.push({
          sheet,
          done: () => {
            resolve([level]);
          },
        });
      }),
  );
  return {
    sheets,
    asked,
    closed,
    /** Paints the first `count` asked for and not painted yet. */
    paint: async (count: number): Promise<void> => {
      for (const { done } of asked.splice(0, count)) done();
      await setImmediate();
    },
  };
}

const idsOf = (boards: ReadonlyArray<{ id: string }>): string[] =>
  boards.map(({ id }) => id);

describe('openSheets', () => {
  it('hangs a sheet once it is painted, and asks for its picture once', async () => {
    const { sheets, asked, paint } = sheetsBy();
    assert.deepEqual(sheets([hangs(HERE)]), []);
    assert.deepEqual(sheets([hangs(HERE)]), []);
    assert.equal(asked.length, 1);
    await paint(1);
    const boards = sheets([hangs(HERE)]);
    assert.deepEqual(idsOf(boards), [HERE.id]);
    assert.equal(boards[0]?.sheetOf, '20/3/4');
    assert.equal(asked.length, 0);
  });

  it('has one that was soon to be seen hang at first sight', async () => {
    const { sheets, asked, paint } = sheetsBy();
    assert.deepEqual(sheets([], [HERE]), []);
    await paint(1);
    assert.deepEqual(idsOf(sheets([hangs(HERE)])), [HERE.id]);
    assert.equal(asked.length, 0);
  });

  it('asks for a sheet as it was drawn before the frames it twitches in, and for those in view before those to come', () => {
    const { sheets, asked } = sheetsBy();
    sheets([hangs(HERE, { frames: [12, 13], shown: 12 })], [THERE]);
    const drawings = asked.map(({ sheet }) => sheet.drawing);
    assert.deepEqual(
      asked.map(({ sheet }) => sheet.sheetOf),
      ['20/3/4', '20/3/4', '20/3/4', '20/3/5'],
    );
    assert.equal(drawings[0], DRAWN);
    assert.notDeepEqual(drawings[1], DRAWN);
    assert.notDeepEqual(drawings[2], drawings[1]);
  });

  it('hangs a sheet still until the frame it twitches in is there', async () => {
    const { sheets, paint } = sheetsBy();
    const jerking = hangs(HERE, { frames: [12], shown: 12 });
    sheets([jerking]);
    await paint(1);
    assert.deepEqual(idsOf(sheets([jerking])), [HERE.id]);
    await paint(1);
    assert.deepEqual(idsOf(sheets([jerking])), [`${HERE.id}/12`]);
  });

  it('keeps the picture of a sheet left behind for the next room, and lets go of it past that', async () => {
    const { sheets, asked, closed, paint } = sheetsBy();
    sheets([hangs(HERE, { frames: [12], shown: null })]);
    await paint(2);
    sheets([], [HERE]);
    // Its frames are no use from there.
    assert.equal(closed.length, 1);
    assert.deepEqual(idsOf(sheets([hangs(HERE)])), [HERE.id]);
    assert.equal(asked.length, 0);
    sheets([]);
    assert.equal(closed.length, 2);
  });

  it('lets go of a picture that comes when it is wanted no more', async () => {
    const { sheets, closed, paint } = sheetsBy();
    sheets([], [HERE]);
    sheets([]);
    await paint(1);
    assert.deepEqual(closed, [HERE.sheet]);
    assert.deepEqual(sheets([hangs(HERE)]), []);
  });
});
