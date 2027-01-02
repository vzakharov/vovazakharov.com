import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/shared/pad';

import { pressesFed, pressesRead, pressing } from './presses';

const { left, right, button } = PAD;

const readFor = (ticks: number, read: () => number): number[] =>
  Array.from({ length: ticks }, () => read());

describe('presses', () => {
  it('read back as they were made, tick for tick', () => {
    const held = [0, 0, left, left, left | button, left, 0, right, right];
    const { note, presses } = pressing();
    for (const input of held) note(input);
    assert.deepEqual(readFor(held.length, pressesRead(presses)), held);
    const pressedAtOnce = held.slice(2);
    const other = pressing();
    for (const input of pressedAtOnce) other.note(input);
    assert.deepEqual(
      readFor(pressedAtOnce.length, pressesRead(other.presses)),
      pressedAtOnce,
    );
  });

  it('are as many as the changes, however long the play', () => {
    const { note, presses } = pressing();
    for (let tick = 0; tick < 9000; tick += 1) note(tick < 4500 ? 0 : left);
    assert.equal(presses.length, 1);
  });

  it('go on where more are put at their end', () => {
    const presses: number[] = [];
    const { note, presses: made } = pressing();
    const read = pressesRead(presses);
    for (const input of [left, left, 0]) note(input);
    presses.push(...made);
    assert.deepEqual(readFor(3, read), [left, left, 0]);
    for (const input of [0, button]) note(input);
    presses.push(...made.slice(presses.length));
    assert.deepEqual(readFor(2, read), [0, button]);
  });

  it('are forgotten once they are read, where they are fed', () => {
    const { note, presses } = pressing();
    const held = [left, 0, right, right, 0];
    for (const input of held) note(input);
    const { feed, hands, unread } = pressesFed();
    feed(presses.slice(0, 1));
    feed([]);
    feed(presses.slice(1));
    assert.equal(unread(), presses.length);
    assert.deepEqual(readFor(held.length, hands), held);
    assert.equal(unread(), 0);
    feed([button]);
    assert.deepEqual(readFor(2, hands), [button, button]);
  });
});
