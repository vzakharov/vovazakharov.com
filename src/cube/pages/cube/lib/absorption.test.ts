import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    absorbedNow,
    absorbedOn,
    type Absorption,
    type Heed,
    UNABSORBED,
} from './absorption';

const PLAYING: Heed = { lives: 3 };
const WATCHING: Heed = { lives: null };

/** `from` after `seconds` at `heed`, a frame at a time, and what each frame showed. */
function after(
  from: Absorption,
  heed: Heed | null,
  seconds: number,
  rate = 60,
): { end: Absorption; seen: number[] } {
  let end = from;
  const seen = [absorbedNow(end)];
  for (let frame = 0; frame < seconds * rate; frame += 1) {
    end = absorbedOn(end, heed, 1 / rate);
    seen.push(absorbedNow(end));
  }
  return { end, seen };
}

const largestStep = (seen: readonly number[]): number =>
  Math.max(...seen.slice(1).map((one, at) => Math.abs(one - (seen[at] ?? 0))));

describe('absorbedOn', () => {
  it('takes some three to five seconds to stop noticing the room', () => {
    assert.ok(after(UNABSORBED, PLAYING, 1).end.absorbed < 0.4);
    assert.ok(after(UNABSORBED, PLAYING, 3).end.absorbed > 0.85);
    assert.ok(after(UNABSORBED, PLAYING, 5).end.absorbed > 0.97);
  });

  it('comes back slower than it went', () => {
    const { end } = after(UNABSORBED, PLAYING, 20);
    const went = after(UNABSORBED, PLAYING, 3).end.absorbed;
    const back = 1 - after(end, null, 3).end.absorbed;
    assert.ok(back < went);
    assert.ok(after(end, null, 12).end.absorbed < 0.01);
  });

  it('goes only part of the way for somebody who watches', () => {
    const { absorbed } = after(UNABSORBED, WATCHING, 20).end;
    assert.ok(absorbed > 0.2 && absorbed < 0.5);
  });

  it('is the same whatever the frame rate', () => {
    const smooth = after(UNABSORBED, PLAYING, 2, 120).end.absorbed;
    const rough = after(UNABSORBED, PLAYING, 2, 10).end.absorbed;
    assert.ok(Math.abs(smooth - rough) < 1e-9);
  });

  it('brings a little back for about a second when a life is lost, and never steps', () => {
    const { end } = after(UNABSORBED, PLAYING, 20);
    const { seen } = after(end, { lives: 2 }, 3);
    const least = Math.min(...seen);
    assert.ok(least > 0.6 && least < 0.85);
    assert.ok((seen.at(-1) ?? 0) > 0.99);
    assert.ok(largestStep(seen) < 0.02);
    assert.ok(largestStep(after(UNABSORBED, PLAYING, 6).seen) < 0.02);
  });

  it('jolts nobody who asks for stillness, nor for a life won', () => {
    const { end } = after(UNABSORBED, PLAYING, 20);
    assert.equal(absorbedOn(end, { lives: 2 }, 0.02, true).jolted, null);
    assert.equal(absorbedOn(end, { lives: 4 }, 0.02).jolted, null);
  });
});
