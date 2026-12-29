import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import type { Drawing } from '@/cube/shared/backend-protocol';

import { ASKED_AGAIN_AFTER, openDrawings } from './drawings';

const ROOM = '20/3/4';
const PINNED = 5000;
const DRAWN: Drawing = [
  { kind: 'ballpoint', ink: 0x10_20_30, points: [1, 2, 3, 4] },
];

/** The drawings of a world whose answers are `answers`, one after another, what it was asked, and what the player has `hung`. */
function drawingsFrom(...answers: Array<Drawing | null | Error>) {
  let at = 0;
  const hung = new Map<string, Drawing>();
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
    { hung },
  );
  return {
    asked,
    failed,
    hung,
    /** The drawing of `ROOM`, pinned when it says, and redrawn then if at all. */
    seen: (pinnedAt = PINNED, redrawn?: number) =>
      drawingOf(ROOM, { pinnedAt, redrawn }),
    wait: (ms: number) => {
      at += ms;
    },
  };
}

describe('openDrawings', () => {
  it('asks for a drawing once, however often it is looked for, and keeps it', async () => {
    const { asked, seen, wait } = drawingsFrom(DRAWN);
    assert.equal(seen(), null);
    assert.equal(seen(), null);
    await setImmediate();
    assert.equal(seen(), DRAWN);
    wait(ASKED_AGAIN_AFTER);
    assert.equal(seen(), DRAWN);
    assert.deepEqual(asked, [ROOM]);
  });

  it('asks for the one that hangs in its place, and shows no more of the first', async () => {
    const next: Drawing = [{ kind: 'ballpoint', ink: 0, points: [9, 9] }];
    const { asked, seen } = drawingsFrom(DRAWN, next);
    seen();
    await setImmediate();
    assert.equal(seen(PINNED + 1), null);
    await setImmediate();
    assert.equal(seen(PINNED + 1), next);
    assert.equal(asked.length, 2);
  });

  it('asks for one again each time it is redrawn, the player’s own too', async () => {
    const next: Drawing = [{ kind: 'ballpoint', ink: 0, points: [9, 9] }];
    const { asked, hung, seen } = drawingsFrom(next, DRAWN);
    hung.set(ROOM, DRAWN);
    assert.equal(seen(PINNED, PINNED + 1), null);
    await setImmediate();
    assert.equal(seen(PINNED, PINNED + 1), next);
    assert.equal(seen(PINNED, PINNED + 2), null);
    await setImmediate();
    assert.equal(seen(PINNED, PINNED + 2), DRAWN);
    assert.equal(asked.length, 2);
  });

  it("has the player's own at once, and never asks for it", async () => {
    const { asked, hung, seen } = drawingsFrom();
    hung.set(ROOM, DRAWN);
    assert.equal(seen(), DRAWN);
    await setImmediate();
    assert.equal(seen(), DRAWN);
    assert.deepEqual(asked, []);
    // The wall has yet to show it, and it alone says when it does.
    assert.equal(hung.get(ROOM), DRAWN);
  });

  it("takes the player's own for that pinning's alone, and asks for another in its place", () => {
    const { asked, hung, seen } = drawingsFrom();
    hung.set(ROOM, DRAWN);
    seen();
    assert.equal(seen(PINNED + 1), null);
    assert.deepEqual(asked, [ROOM]);
    assert.equal(hung.has(ROOM), false);
  });

  it('asks again a while after the world could not say', async () => {
    const { asked, seen, wait } = drawingsFrom(null, DRAWN);
    seen();
    await setImmediate();
    wait(ASKED_AGAIN_AFTER - 1);
    assert.equal(seen(), null);
    assert.equal(asked.length, 1);
    wait(1);
    assert.equal(seen(), null);
    await setImmediate();
    assert.equal(seen(), DRAWN);
    assert.equal(asked.length, 2);
  });

  it('tells of an answer that is no drawing, and leaves the world alone from then', async () => {
    const failure = new Error('not strokes');
    const { asked, failed, seen, wait } = drawingsFrom(failure);
    seen();
    await setImmediate();
    wait(ASKED_AGAIN_AFTER);
    assert.equal(seen(), null);
    assert.deepEqual(failed, [failure]);
    assert.equal(asked.length, 1);
  });
});
