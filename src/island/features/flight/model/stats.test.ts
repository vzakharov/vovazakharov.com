import assert from 'node:assert/strict';
import { it } from 'node:test';

import { playbackGap, rates } from './stats';

it('distinguishes delivery gaps from local drops and slow rendering', () => {
  const native = { fps: 30, sent: 30, targetMbps: 3 };
  assert.equal(playbackGap(native, 8, 0), true);
  assert.equal(playbackGap(native, 8, 21), false);
  assert.equal(playbackGap(native, 26, 0), false);
  assert.equal(playbackGap({ ...native, sent: 12 }, 4, 0), false);
  assert.equal(playbackGap({ fps: 30, sent: 30 }, 0, 0), false);
  assert.equal(playbackGap(undefined, 0, 0), false);
});
const first = {
  id: 'a',
  timestamp: 1000,
  kind: 'video',
  type: 'outbound-rtp',
  framesEncoded: 13,
  framesSent: 8,
  bytesSent: 100,
} as const;
it('uses interval rates for each stage and preserves a real stall', () => {
  const stat = rates(first, {
    ...first,
    timestamp: 3000,
    framesEncoded: 73,
    bytesSent: 1_000_100,
  });
  assert.equal(stat.encoded, 30);
  assert.equal(stat.sent, 0);
  assert.equal(stat.mbps, 4);
  assert.equal(stat.decoded, undefined);
});
it('does not report missing, reset or stale samples as 0 fps', () => {
  assert.deepEqual(rates(undefined, first), {});
  assert.deepEqual(rates(first, first), {});
  assert.deepEqual(rates(first, { ...first, timestamp: 5000 }), {});
  assert.deepEqual(rates(first, { ...first, id: 'b', timestamp: 2000 }), {});
  assert.equal(
    rates(first, { ...first, timestamp: 2000, framesSent: 0 }).sent,
    undefined,
  );
});
it('measures completed and decoded frames separately from packet loss', () => {
  const input = {
    ...first,
    type: 'inbound-rtp',
    framesReceived: 6,
    framesDecoded: 3,
    packetsLost: 0,
  } as const;
  const stat = rates(input, {
    ...input,
    timestamp: 2000,
    framesReceived: 36,
    framesDecoded: 7,
    packetsLost: 2,
  });
  assert.equal(stat.received, 30);
  assert.equal(stat.decoded, 4);
  assert.equal(stat.lost, 2);
});
