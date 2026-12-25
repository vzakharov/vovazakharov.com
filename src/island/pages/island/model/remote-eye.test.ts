import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SCRUBS } from '@/island/features/clock/index.test-only';
import { STILL } from '@/island/features/eye';
import { worldNumberSchema } from '@/island/features/flight';

import { advance, OPENING_CLOCK } from '../lib/day';
import { remoteEye } from './remote-eye';

describe('streamed flight', () => {
  it('keeps only the latest world request while terrain rebuilds are throttled', (t) => {
    let now = 0;
    t.mock.method(performance, 'now', () => now);
    const seen: string[] = [];
    const eye = remoteEye((world) => {
      seen.push(world);
    });
    assert.deepEqual(eye.state(), { world: '1', running: false });
    eye.receive({ ...STILL, world: '2' }, 'a');
    eye.receive({ ...STILL, world: '3' }, 'a');
    eye.receive({ ...STILL, world: '4' }, 'b');
    eye.receive({ ...STILL, world: '3' }, 'a');
    eye.receive(STILL, 'c');
    now = 999;
    eye.read();
    assert.deepEqual(seen, ['2']);
    now = 1000;
    eye.read();
    eye.receive(STILL, 'b');
    assert.deepEqual(seen, ['2', '4']);
    assert.equal(eye.state().world, '4');
  });
  it('adds peers before clamping, consumes motion once and releases only the departing peer', () => {
    const eye = remoteEye();
    const move = { ...STILL, steer: [1, -1], climb: -1, turn: 1, tilt: -1 };
    const drag = { shift: [5, -6], doublings: 2, twist: -5, nod: 1 };
    eye.receive({ ...move, ...drag }, 'a');
    eye.receive({ ...move, ...drag }, 'b');
    eye.receive({ ...STILL, climb: 1, turn: -1 }, 'c');
    eye.receive(STILL, 'idle');
    assert.deepEqual(eye.read(), {
      ...move,
      shift: [8, -8],
      doublings: 4,
      twist: -8,
      nod: 2,
    });
    assert.deepEqual(eye.read(), move);
    eye.remove('a');
    assert.deepEqual(eye.read(), { ...move, climb: 0, turn: 0 });
    eye.receive(STILL, 'b');
    assert.deepEqual(eye.read(), { ...STILL, climb: 1, turn: -1 });
    eye.remove('c');
    assert.deepEqual(eye.read(), STILL);
  });
  it('expires movement and scrubbing per peer while preserving active Shift', (t) => {
    let now = 0;
    t.mock.method(performance, 'now', () => now);
    const clock = { scrub: 1, fast: true, toggle: 0 };
    const eye = remoteEye();
    eye.receive({ ...STILL, climb: 1, clock }, 'a');
    now = 200;
    eye.receive({ ...STILL, turn: 1, clock: { ...clock, fast: false } }, 'b');
    eye.receive(STILL, 'idle');
    assert.deepEqual(eye.time.read(), { scrub: 1, fast: true, toggled: false });
    eye.receive(
      { ...STILL, turn: 1, clock: { ...clock, scrub: -1, fast: false } },
      'b',
    );
    assert.equal(eye.time.read().scrub, 0);
    now = 301;
    assert.deepEqual(eye.read(), { ...STILL, turn: 1 });
    assert.deepEqual(eye.time.read(), {
      scrub: -1,
      fast: false,
      toggled: false,
    });
    eye.remove('b');
    assert.equal(eye.time.read().scrub, 0);
  });
  it('counts each clock press once per connection despite idle, lost or reordered packets', (t) => {
    let now = 0;
    t.mock.method(performance, 'now', () => now);
    const eye = remoteEye();
    const send = (peer: string, toggle: number) => {
      eye.receive({ ...STILL, clock: { scrub: 0, fast: false, toggle } }, peer);
    };
    send('a', 1);
    send('b', 0);
    assert.equal(eye.state().running, true);
    assert.equal(eye.time.read().toggled, true);
    now = 500;
    send('a', 1);
    send('a', 0);
    send('a', 1);
    send('a', 3);
    assert.equal(eye.time.read().toggled, false);
    send('b', 1);
    assert.equal(eye.state().running, false);
    assert.equal(eye.time.read().toggled, true);
    eye.remove('b');
    send('b', 1);
    eye.remove('b');
    assert.equal(eye.time.read().toggled, true);
    assert.equal(eye.state().running, true);
  });
  it('switches to Earth once despite repeated packets and rejects invalid worlds', () => {
    const seen: string[] = [];
    const eye = remoteEye((world) => {
      seen.push(world);
    });
    for (const world of ['00', '-1', '1@1,2', '1'.repeat(129), '0', '0']) {
      eye.receive({ ...STILL, world });
    }
    assert.deepEqual(seen, ['0']);
    assert.equal(worldNumberSchema.parse('42'), '42');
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
      { ...STILL, climb: 1, clock: { scrub: 0, fast: false, toggle: -1 } },
      { ...STILL, climb: 1, clock: { scrub: 0, fast: false, toggle: 0.5 } },
      { ...STILL, climb: 1, key: 'Escape' },
      null,
    ])
      eye.receive(bad);
    assert.deepEqual(eye.read(), STILL);
  });
});
