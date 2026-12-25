import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { answerOf, slotOf } from './input';

describe('answerOf', () => {
  it('goes by the letter a key types, whatever its case or place', () => {
    assert.equal(answerOf('y', 'KeyY'), 'yes');
    assert.equal(answerOf('N', 'KeyN'), 'no');
    // A German board types y where a US one has z.
    assert.equal(answerOf('y', 'KeyZ'), 'yes');
    assert.equal(answerOf('z', 'KeyY'), null);
    assert.equal(answerOf('e', 'KeyE'), null);
  });

  it('goes by the key’s place on a board that types no Latin letter', () => {
    assert.equal(answerOf('н', 'KeyY'), 'yes');
    assert.equal(answerOf('т', 'KeyN'), 'no');
    assert.equal(answerOf('у', 'KeyE'), null);
    assert.equal(answerOf('Enter', 'Enter'), null);
  });
});

describe('slotOf', () => {
  it('goes by the key’s place, on the row or the pad, from one to nine', () => {
    assert.equal(slotOf('Digit1', []), 1);
    assert.equal(slotOf('Numpad9', ['KeyW']), 9);
    assert.equal(slotOf('Digit0', []), null);
    assert.equal(slotOf('KeyX', []), null);
  });

  it('leaves the digits of a floor to go to alone', () => {
    const going = ['KeyG', 'KeyO', 'KeyT', 'KeyO'];
    assert.equal(slotOf('Digit1', going), null);
    assert.equal(slotOf('Digit5', [...going, 'Digit1']), null);
    assert.equal(slotOf('Digit5', ['KeyO', 'KeyT', 'KeyO', 'Digit1']), 5);
  });
});
