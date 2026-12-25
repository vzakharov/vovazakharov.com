import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { completeScript, everyAct, readScript, spellScript } from '../../acts';
import { findFor, type Slot } from './find';

const SHORT: Slot = { number: '3', strangeness: 0 };
/** One whose first game is turned down, and whose next has another inside. */
const LONG: Slot = { number: '418000000000000008', strangeness: 0.6 };

describe('findFor', () => {
  it('finds a game that its sentence says whole, with a verdict for each act', () => {
    for (const slot of [SHORT, LONG]) {
      const { text, verdicts } = findFor(slot);
      const reading = readScript(text);
      assert.deepEqual(reading.unknown, []);
      const script = completeScript(reading);
      assert.ok('acts' in script, text);
      assert.equal(spellScript(script), text);
      assert.equal(everyAct(script.acts).length, verdicts.length);
      for (const { fault } of verdicts) {
        assert.ok(fault === null || fault === 'hopeless', `${text}: ${fault}`);
      }
      // A machine of a long number has games that no short one could.
      assert.equal(reading.number.length > 6, slot === LONG);
    }
  });

  it('finds the same game each time, and tells of each it turned down', () => {
    const found = [0, 1].map(() => {
      let turnedDown = 0;
      const { text, verdicts } = findFor(LONG, () => {
        turnedDown += 1;
      });
      return { text, verdicts, turnedDown };
    });
    assert.deepEqual(found[0], found[1]);
    assert.ok(found[0] !== undefined && found[0].turnedDown > 0);
  });
});
