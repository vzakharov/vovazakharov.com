import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url, type Entry } from '@/cube/shared/backend-protocol';
import type { Creature } from '@/cube/features/happenings';

import { waitingIn } from './drawings-waiting';

const by = base64url(new Uint8Array(32).fill(1));
const drawing = (
  seq: number,
  room: string,
  at: number,
  fate?: 'hidden',
): Entry => ({
  seq,
  about: 'drawing',
  room,
  receipt: { by, paid: 999, at },
  reserved: 999,
  fate,
});
const creature = (restroom: string, pinnedAt: number): Creature => ({
  folder: 'somebody',
  hangsIn: 'live',
  restroom,
  pinnedAt,
  whatItIs: 'Somebody.',
});

const LEDGER: readonly Entry[] = [
  { seq: 1, about: 'find', room: '20/3/3' },
  drawing(2, '20/9/9', 200),
  drawing(3, '20/3/3', 100),
  drawing(4, '27/1/1', 50, 'hidden'),
  { seq: 5, about: 'undone', thing: 'drawing/7/1/1' },
];
const roomsOf = (creatures: readonly Creature[], world = 'live') =>
  waitingIn(world, LEDGER, creatures).waiting.map(({ room }) => room);

describe('the drawings waiting for a creature', () => {
  it('are those that hang and are shown, the oldest first', () => {
    assert.deepEqual(roomsOf([]), ['20/3/3', '20/9/9']);
  });

  it('are none that a creature was made of, in that world and of that very drawing', () => {
    const made = creature('20/3/3', 100);
    assert.deepEqual(roomsOf([made]), ['20/9/9']);
    assert.deepEqual(roomsOf([made], 'preview'), ['20/3/3', '20/9/9']);
    assert.deepEqual(roomsOf([creature('20/3/3', 99)]), ['20/3/3', '20/9/9']);
  });
});

describe('the creatures bereft of their drawing', () => {
  it('are those whose player took it back, or whose restroom has another by now', () => {
    const undone = creature('7/1/1', 10);
    const replaced = creature('20/3/3', 99);
    const creatures = [undone, creature('20/9/9', 200), replaced];
    assert.deepEqual(waitingIn('live', LEDGER, creatures).bereft, [
      undone,
      replaced,
    ]);
    assert.deepEqual(waitingIn('preview', LEDGER, creatures).bereft, []);
  });

  it('are none whose drawing is only hidden', () => {
    const hidden = creature('27/1/1', 50);
    assert.deepEqual(waitingIn('live', LEDGER, [hidden]).bereft, []);
  });
});
