import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { blankGlass } from '@/arcade/shared/glass';
import { PAD } from '@/arcade/entities/game';
import type { Picture } from '@/arcade/features/picture';

import { type Offer, recordingOf } from './recording';

const glass = blankGlass();
const FRAME = 1 / 60;
const { left, right, button } = PAD;

const TABLE = {
  scores: [
    { who: 'mey-buzbof', score: 2000 },
    { who: 'mey-buzbof', score: 1240 },
  ],
  own: 1,
};

/** A machine that asks about a score of 1240, and what its glass was last given to show. */
function asked({
  isUnkeepable = false,
  isUnheard = false,
  isRefused = false,
} = {}) {
  let puts = 0;
  let scene: Parameters<Picture['paint']>[0] | null = null;
  const picture: Picture = {
    paint: (shown) => {
      scene = shown;
    },
    marquee: () => {
      throw new Error('Nobody asked for its name');
    },
    cardPages: 1,
    partAt: () => {
      throw new Error('Nobody went anywhere');
    },
    behind: () => [],
  };
  const record: Offer['record'] = async () => {
    puts += 1;
    await setImmediate();
    if (isUnheard) throw new Error('Nobody there');
    return isRefused ? 'NO ROOM' : TABLE;
  };
  const recording = recordingOf(picture, 1240, {
    asks: 'KEEP IT?',
    record: isUnkeepable ? null : record,
  });
  const hold = (input: number, seconds: number): void => {
    for (let past = 0; past < seconds; past += FRAME) {
      recording.frame(FRAME, input, glass);
    }
  };
  /** Presses each of `inputs` for a moment, one after another. */
  const press = (...inputs: number[]): void => {
    for (const input of inputs) {
      hold(input, 0.05);
      hold(0, 0.05);
    }
  };
  return {
    ...recording,
    hold,
    press,
    /** How often it was asked to put the score on the machine. */
    puts: () => puts,
    /** Reads the question and says yes, and then reads what comes of it. */
    keep: async (): Promise<void> => {
      hold(0, 1);
      press(right, button);
      await setImmediate();
      await setImmediate();
      hold(0, 0.6);
    },
    /** The table the glass shows; null where it shows none. */
    table: () => (scene?.show === 'scores' ? scene : null),
    /** The answers on the glass, and what it says under the score. */
    shown: () => {
      assert.ok(scene?.show === 'asks');
      const { choices, says } = scene;
      return { choices: choices.join(' '), says: says.at(-1) };
    },
  };
}

describe('recordingOf', () => {
  it('puts the score on the machine by one answer, once, and shows it there', async () => {
    const { hold, press, puts, keep, shown, table, isOver } = asked();
    hold(0, 0.1);
    assert.deepEqual(shown(), { choices: 'NO YES', says: 'KEEP IT?' });
    const kept = keep();
    assert.deepEqual(shown(), { choices: '', says: 'ONE MOMENT' });
    press(button, button);
    await kept;
    const { seconds, ...scene } = table() ?? {};
    assert.ok(seconds !== undefined);
    assert.deepEqual(scene, { show: 'scores', ...TABLE });
    assert.ok(!isOver());
    press(button);
    assert.ok(isOver());
    assert.equal(puts(), 1);
  });

  it('charges nobody who only hammers the button', () => {
    const { hold, press, puts, isOver } = asked();
    hold(button, 0.3);
    press(button, button);
    assert.ok(!isOver());
    hold(0, 1);
    press(button);
    assert.ok(isOver());
    assert.equal(puts(), 0);
  });

  it('does not wait for ever', () => {
    const { hold, press, puts, isOver } = asked();
    hold(0, 1);
    press(right, left, right);
    hold(0, 19);
    assert.ok(!isOver());
    hold(0, 2);
    assert.ok(isOver());
    assert.equal(puts(), 0);
  });

  it('asks again where the world did not hear', async () => {
    const { press, puts, keep, shown } = asked({ isUnheard: true });
    await keep();
    assert.equal(shown().says, 'NO ANSWER: TRY AGAIN');
    press(button);
    assert.equal(shown().says, 'KEEP IT?');
    await keep();
    assert.equal(puts(), 2);
  });

  it('says why it was refused', async () => {
    const { press, keep, shown, isOver } = asked({ isRefused: true });
    await keep();
    assert.deepEqual(shown(), { choices: '', says: 'NO ROOM' });
    press(button);
    assert.ok(isOver());
  });

  it('only says why where a score cannot be kept, for a while', () => {
    const { hold, shown, isOver } = asked({ isUnkeepable: true });
    hold(0, 1);
    assert.deepEqual(shown(), { choices: '', says: 'KEEP IT?' });
    hold(0, 5);
    assert.ok(isOver());
  });
});
