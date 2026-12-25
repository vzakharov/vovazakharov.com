import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { MOST_AT_ONCE } from '@/cube/shared/backend-protocol';

import {
  clockHeld,
  MACHINE,
  playSaid,
  worldOfSeats,
} from './arcade-seats.test-kit';
import { wireTo } from './arcade-wire';

const TAKE = { seat: 'take', machine: MACHINE };
const COIN = { seat: 'coin', seed: 7, text: 'hunt by shoot #7' };

/** Somebody who has just sat down, and the world they play in. */
function sat() {
  const pass = clockHeld();
  const world = worldOfSeats();
  const wire = wireTo(world.seats);
  const refused = mock.fn();
  wire.take(MACHINE, refused);
  return { ...world, wire, pass, refused, ...playSaid() };
}

describe('wireTo', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('tells of a seat, a coin and every press once, a few times a second', () => {
    const { wire, play, goOn, said, pass } = sat();
    assert.deepEqual(said(), []);
    wire.tell(null);
    assert.deepEqual(said(), [TAKE]);
    goOn(1, 16);
    wire.tell(play);
    assert.deepEqual(said(), [
      COIN,
      { seat: 'press', presses: [16], until: 1 },
    ]);
    goOn(2, 33);
    pass(100);
    wire.tell(play);
    assert.deepEqual(said(), []);
    goOn(3, 64);
    pass(100);
    wire.tell(play);
    assert.deepEqual(said(), [{ seat: 'press', presses: [33, 64], until: 6 }]);
    pass(200);
    wire.tell(play);
    assert.deepEqual(said(), []);
    wire.letGo();
    wire.tell(play);
    assert.deepEqual(said(), [{ seat: 'leave' }]);
  });

  it('tells a world it had lost of the whole play, no message over its size', () => {
    const { wire, play, goOn, said, pass, lose, comeBack } = sat();
    lose();
    goOn(9000, ...Array.from({ length: MOST_AT_ONCE + 5 }, () => 32));
    wire.tell(play);
    pass(1000);
    comeBack();
    wire.tell(play);
    const [take, coin, first, second, ...more] = said();
    assert.deepEqual([take, coin, more], [TAKE, COIN, []]);
    assert.ok(first?.seat === 'press' && second?.seat === 'press');
    assert.deepEqual(
      [first.presses.length, second.presses.length],
      [MOST_AT_ONCE, 5],
    );
    assert.deepEqual([first.until, second.until], [0, 9000]);
  });

  it('sends off who finds somebody else there, and nobody who has long played', () => {
    const early = sat();
    early.wire.tell(null);
    early.tell({ seat: 'refused', machine: MACHINE });
    assert.equal(early.refused.mock.callCount(), 1);
    mock.restoreAll();

    const { wire, play, said, pass, refused, tell, comeBack } = sat();
    wire.tell(play);
    pass(60_000);
    comeBack();
    wire.tell(play);
    tell({ seat: 'refused', machine: MACHINE });
    assert.equal(refused.mock.callCount(), 0);
    said();
    pass(1000);
    wire.tell(play);
    assert.deepEqual(said(), []);
    // The seat was held by the connection this page had lost.
    tell({ seat: 'free', machine: MACHINE });
    wire.tell(play);
    assert.deepEqual(said().slice(0, 2), [TAKE, COIN]);
  });
});
