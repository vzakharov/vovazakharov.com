import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pathHash } from '@/dice/shared/roll';

import { finished } from '@/arcade/shared/steps';

import { completeScript, everyAct, readScript, spellScript } from '../../act';
import { findFor, type Slot } from './find';

const SHORT: Slot = { number: '3', strangeness: 0 };
/** One whose first game is turned down, and whose next has another inside. */
const LONG: Slot = { number: '418000000000000065', strangeness: 0.6 };

/** What a few machines hold, found within seconds each, and the fingerprints of what the critic made of it. */
const HELD = [
  {
    number: '85',
    strangeness: 0,
    text: 'gather by touch against hunters with power and bags as walk in solid #538492',
    verdicts: 1_790_948_696,
  },
  {
    number: '50',
    strangeness: 0.25,
    text: 'order by match with vast as ship in open #377522 heat 1.12',
    verdicts: 3_541_324_025,
  },
  {
    number: '900001',
    strangeness: 0.25,
    text: 'settle by shove as walk in blocks #380144396592 heat 1.11',
    verdicts: 2_385_192_709,
  },
  {
    number: '1737833',
    strangeness: 0.5,
    text: 'gather by ball by serve with yours as rail in open #372003175086 heat 1.37',
    verdicts: 3_828_187_468,
  },
  {
    number: '1036',
    strangeness: 0.25,
    text: 'hunt by touch as car in loop #998724938816 heat 1.18',
    verdicts: 2_567_096_572,
  },
  {
    number: '57',
    strangeness: 0.5,
    text: 'hunt by shoot as walk in blocks #567745 heat 1.27',
    verdicts: 1_057_907_601,
  },
  {
    number: '78',
    strangeness: 0.75,
    text: 'fetch by shoot against haunting and starving with inward as ship in open #196293 heat 1.38',
    verdicts: 1_546_182,
  },
  {
    number: '29',
    strangeness: 1,
    text: 'turn by agent by carry against haunting as walk in open #578829 heat 1.6',
    verdicts: 850_838_484,
  },
  {
    number: '64',
    strangeness: 1,
    text: 'paint by twice by shoot against patrols and starving with wrap and power as skid in pillars #875215 heat 1.66',
    verdicts: 257_693_160,
  },
];

/** What to do where a machine holds something else. */
const RAISE =
  'Browsers keep what they found under LANGUAGE_VERSION: raise its minor part, and write here what this machine holds now';

describe('findFor', () => {
  it('finds a game that its sentence says whole, with a verdict for each act', () => {
    for (const slot of [SHORT, LONG]) {
      const { text, verdicts } = finished(findFor(slot));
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
      const looking = findFor(LONG, () => {
        turnedDown += 1;
      });
      const { text, verdicts } = finished(looking);
      return { text, verdicts, turnedDown };
    });
    assert.deepEqual(found[0], found[1]);
    assert.ok(found[0] !== undefined && found[0].turnedDown > 0);
  });

  it('finds what each machine held before, for as long as the language is of one version', () => {
    for (const { number, strangeness, ...held } of HELD) {
      const { text, verdicts } = finished(findFor({ number, strangeness }));
      const print = pathHash('0')(JSON.stringify(verdicts));
      assert.deepEqual({ text, verdicts: print }, held, `${number}: ${RAISE}`);
    }
  });
});
