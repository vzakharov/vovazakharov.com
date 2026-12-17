import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SCRUBS } from '@/island/features/clock/index.test-only';
import { STILL } from '@/island/features/eye';
import { worldNumber } from '@/island/features/flight';

import { advance, OPENING_CLOCK } from '../lib/day';
import { remoteEye } from './remote-eye';

describe('streamed flight', () => {
  it('switches to Earth once despite repeated packets and rejects invalid worlds', () => {
    const seen: string[] = [];
    const eye = remoteEye((world) => {
      seen.push(world);
    });
    for (const world of ['00', '-1', '1@1,2', '1'.repeat(129), '0', '0']) {
      eye.receive({ ...STILL, world });
    }
    assert.deepEqual(seen, ['0']);
    assert.equal(worldNumber.parse('42'), '42');
    assert.deepEqual(eye.read(), STILL);
  });
  it('scrubs time with both brackets, Shift and the held-state timeout', () => {
    const eye = remoteEye();
    const send = (code: string, fast = false) => {
      eye.receive({
        ...STILL,
        climb: 1,
        clock: { scrub: SCRUBS[code], fast, running: false },
      });
    };
    send('BracketRight');
    assert.equal(eye.read().climb, 1);
    const day = advance(OPENING_CLOCK, eye.time.read(), 1);
    assert.equal(day.hours, 1);
    send('BracketLeft', true);
    assert.equal(advance(day, eye.time.read(), 1).hours, 19);
    assert.equal(eye.time.read(performance.now() + 301).scrub, 0);
  });
  it('applies repeated clock state only once and ignores malformed input', () => {
    const eye = remoteEye();
    const input = { ...STILL, clock: { scrub: 0, fast: false, running: true } };
    eye.receive(input);
    assert.equal(eye.time.read().toggled, true);
    eye.receive(input);
    assert.equal(eye.time.read().toggled, false);
    eye.receive({
      ...STILL,
      clock: { scrub: 10, fast: false, running: false },
    });
    assert.deepEqual(eye.time.read(), {
      scrub: 0,
      fast: false,
      toggled: false,
    });
    eye.receive({ ...input, clock: { ...input.clock, running: false } });
    assert.equal(eye.time.read().toggled, true);
  });
  it('keeps held keys, consumes motion once and stops on a lost release', () => {
    const eye = remoteEye();
    eye.receive({ ...STILL, climb: 1, doublings: 0.25 });
    eye.receive({ ...STILL, climb: 1, doublings: 0.5 });
    assert.deepEqual(eye.read(), { ...STILL, climb: 1, doublings: 0.75 });
    assert.deepEqual(eye.read(), { ...STILL, climb: 1 });
    assert.deepEqual(eye.read(performance.now() + 301), STILL);
  });
  it('ignores malformed controls and unrelated commands', () => {
    const eye = remoteEye();
    for (const bad of [
      { ...STILL, shift: [5, Infinity] },
      { ...STILL, turn: 3 },
      { ...STILL, climb: 1, key: 'Escape' },
      null,
    ])
      eye.receive(bad);
    assert.deepEqual(eye.read(), STILL);
  });
});
