import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { blankGlass } from '@/arcade/shared/glass';
import { PAD } from '@/arcade/entities/game';
import type { Picture } from '@/arcade/features/picture';

import { type Offer, signingOf } from './signing';

const glass = blankGlass();
const FRAME = 1 / 60;

/** A machine that asks about a score of 1240, and what its glass was last given to show. */
function asked({
  who = 'AAA',
  isUnkeepable = false,
  isUnheard = false,
  isRefused = false,
} = {}) {
  const signed: string[] = [];
  let scene: Parameters<Picture['paint']>[0] | null = null;
  const picture: Picture = {
    paint: (shown) => {
      scene = shown;
    },
    marquee: () => {
      throw new Error('Nobody asked for its name');
    },
    cardPages: 1,
  };
  const record: Offer['record'] = async (letters) => {
    signed.push(letters);
    await setImmediate();
    if (isUnheard) throw new Error('Nobody there');
    if (isRefused) return 'NO ROOM';
    // Somebody else's best, somebody who came to as much, and the one just signed.
    return [
      { who: letters, score: 2000 },
      { who: 'ZZZ', score: 1240 },
      { who: letters, score: 1240 },
    ];
  };
  const signing = signingOf(picture, 1240, {
    asks: 'KEEP IT?',
    letters: who,
    record: isUnkeepable ? null : record,
  });
  const hold = (input: number, seconds: number): void => {
    for (let past = 0; past < seconds; past += FRAME) {
      signing.frame(FRAME, input, glass);
    }
  };
  return {
    signed,
    ...signing,
    hold,
    /** Presses each of `inputs` for a moment, one after another. */
    press: (...inputs: number[]): void => {
      for (const input of inputs) {
        hold(input, 0.05);
        hold(0, 0.05);
      }
    },
    /** The table the glass shows, and which row of it stands out; null where it shows none. */
    table: () => (scene?.show === 'scores' ? scene : null),
    /** The answers on the glass, and which is chosen. */
    shown: () => {
      assert.ok(scene?.show === 'asks');
      const { choices, chosen, says } = scene;
      return { choices: choices.join(''), chosen, says: says.at(-1) };
    },
  };
}

const { left, right, up, down, button } = PAD;

describe('signingOf', () => {
  it('has a score signed with stick and button, and put on the machine once', async () => {
    const { hold, press, shown, table, signed, isOver } = asked();
    hold(0, 1);
    press(right, button);
    // Up from A is B; down from it is round to the last.
    press(up, button, down, button, up, up, down);
    assert.equal(shown().choices, 'B!B');
    press(left, up, right, button);
    assert.deepEqual(signed, ['BAB']);
    press(button, button);
    await setImmediate();
    await setImmediate();
    hold(0, 0.6);
    assert.equal(table()?.scores[2]?.who, 'BAB');
    assert.equal(table()?.own, 2);
    assert.ok(!isOver());
    press(button);
    assert.ok(isOver());
    assert.equal(signed.length, 1);
  });

  it('charges nobody who only hammers the button', () => {
    const { hold, press, signed, isOver } = asked();
    hold(button, 0.3);
    press(button, button);
    assert.ok(!isOver());
    hold(0, 1);
    press(button);
    assert.ok(isOver());
    assert.deepEqual(signed, []);
  });

  it('does not wait for ever', () => {
    const { hold, press, signed, isOver } = asked();
    hold(0, 1);
    press(right, button);
    hold(0, 39);
    assert.ok(!isOver());
    hold(0, 2);
    assert.ok(isOver());
    assert.deepEqual(signed, []);
  });

  it('runs a letter on while the stick is held', () => {
    const { hold, press, shown } = asked();
    hold(0, 1);
    press(right, button);
    hold(up, 1);
    assert.ok(shown().choices > 'EAA');
  });

  it('keeps the letters for another try where the world did not hear', async () => {
    const { hold, press, shown, signed } = asked({
      who: 'VOV',
      isUnheard: true,
    });
    hold(0, 1);
    press(right, button, button, button, button);
    await setImmediate();
    await setImmediate();
    hold(0, 0.6);
    assert.equal(shown().says, 'NO ANSWER: TRY AGAIN');
    press(button);
    assert.equal(shown().choices, 'VOV');
    press(button, button, button);
    assert.deepEqual(signed, ['VOV', 'VOV']);
  });

  it('says why it was refused', async () => {
    const { hold, press, shown, isOver } = asked({ isRefused: true });
    hold(0, 1);
    press(right, button, button, button, button);
    await setImmediate();
    await setImmediate();
    hold(0, 0.6);
    assert.equal(shown().says, 'NO ROOM');
    press(button);
    assert.ok(isOver());
  });

  it('only says why where a score cannot be kept, for a while', () => {
    const { hold, shown, isOver } = asked({ isUnkeepable: true });
    hold(0, 1);
    assert.deepEqual(shown(), { choices: '', chosen: 0, says: 'KEEP IT?' });
    hold(0, 5);
    assert.ok(isOver());
  });
});
