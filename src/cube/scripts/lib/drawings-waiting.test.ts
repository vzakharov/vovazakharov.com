import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

<<<<<<< HEAD
import {
  base64url,
  type Entry,
  type Hung,
  PIN_LICENCE,
} from '@/cube/shared/backend-protocol';
=======
import { base64url, type Entry } from '@/cube/shared/backend-protocol';
import type { Creature } from '@/cube/features/creatures';
>>>>>>> origin/creatures

import { waitingIn } from './drawings-waiting';

const by = base64url(new Uint8Array(32).fill(1));
const licence = PIN_LICENCE;
const drawing = (
  seq: number,
  room: string,
  at: number,
  since: Partial<Hung> = {},
): Entry => ({
  seq,
  about: 'drawing',
  room,
  receipt: { by, paid: 999, at },
  reserved: 999,
  ...since,
});

const LEDGER: readonly Entry[] = [
  { seq: 1, about: 'find', room: '20/3/3' },
  drawing(2, '20/9/9', 200, { licence }),
  drawing(3, '20/3/3', 100, { licence }),
  drawing(4, '27/1/1', 50, { licence, fate: 'hidden' }),
  drawing(6, '27/5/5', 40, { licence, creature: 'somebody' }),
  drawing(7, '27/6/6', 30),
  { seq: 5, about: 'undone', thing: 'drawing/7/1/1' },
];
const roomsOf = (hung: readonly Hung[]) => hung.map(({ room }) => room);

describe('the drawings waiting for a creature', () => {
  it('are those that are shown, that nothing climbs out of yet, the oldest first', () => {
    assert.deepEqual(roomsOf(waitingIn(LEDGER).waiting), ['20/3/3', '20/9/9']);
  });

  it('are told from those nobody was asked the licence for', () => {
    assert.deepEqual(roomsOf(waitingIn(LEDGER).unlicensed), ['27/6/6']);
  });
});
