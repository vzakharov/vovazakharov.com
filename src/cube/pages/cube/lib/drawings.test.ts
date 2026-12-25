import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import type { Drawing } from '@/cube/shared/backend-protocol';

import { ASKED_AGAIN_AFTER, openDrawings } from './drawings';

const ROOM = '20/3/4';
const DRAWN: Drawing = [{ ink: 0x10_20_30, points: [1, 2, 3, 4] }];

/** The drawings of a world whose answers are `answers`, one after another, and what it was asked. */
function drawingsFrom(...answers: Array<Drawing | null | Error>) {
  let at = 0;
  const asked: string[] = [];
  const failed: Error[] = [];
  const drawingOf = openDrawings(
    async (room) => {
      asked.push(room);
      const answer = answers.shift() ?? null;
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve(answer);
    },
    (error) => {
      failed.push(error);
    },
    () => at,
  );
  return {
    asked,
    failed,
    drawingOf,
    wait: (ms: number) => {
      at += ms;
    },
  };
}

describe('openDrawings', () => {
  it('asks for a drawing once, however often it is looked for, and keeps it', async () => {
    const { asked, drawingOf, wait } = drawingsFrom(DRAWN);
    assert.equal(drawingOf(ROOM), null);
    assert.equal(drawingOf(ROOM), null);
    await setImmediate();
    assert.equal(drawingOf(ROOM), DRAWN);
    wait(ASKED_AGAIN_AFTER);
    assert.equal(drawingOf(ROOM), DRAWN);
    assert.deepEqual(asked, [ROOM]);
  });

  it('asks again a while after the world could not say', async () => {
    const { asked, drawingOf, wait } = drawingsFrom(null, DRAWN);
    drawingOf(ROOM);
    await setImmediate();
    wait(ASKED_AGAIN_AFTER - 1);
    assert.equal(drawingOf(ROOM), null);
    assert.equal(asked.length, 1);
    wait(1);
    assert.equal(drawingOf(ROOM), null);
    await setImmediate();
    assert.equal(drawingOf(ROOM), DRAWN);
    assert.equal(asked.length, 2);
  });

  it('tells of an answer that is no drawing, and leaves the world alone from then', async () => {
    const failure = new Error('not strokes');
    const { asked, failed, drawingOf, wait } = drawingsFrom(failure);
    drawingOf(ROOM);
    await setImmediate();
    wait(ASKED_AGAIN_AFTER);
    assert.equal(drawingOf(ROOM), null);
    assert.deepEqual(failed, [failure]);
    assert.equal(asked.length, 1);
  });
});
