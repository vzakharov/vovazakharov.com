import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { pick } from '@/kernel/shared/lib/collections';

import { blankGlass } from '@/arcade/shared/glass';
import { LANGUAGE_VERSION, PAD } from '@/arcade/entities/game';
import { type Held, holdingOf, type Play } from '@/arcade/widgets/machine';

import {
  type Asked,
  type Denial,
  type Entry,
  LONGEST_PLAY,
  overlaid,
} from '@/cube/shared/backend-protocol';
import { SCORE_PRICE } from '@/cube/entities/world';

import { NOBODY_SIGNED_IN } from '../lib/nobody';
import { toldFrom } from '../lib/told';
import { recordsOf } from './arcade-records';
import { MACHINE, playSaid } from './arcade-seats.test-kit';

/** Better than any name a machine comes with. */
const SCORE = 90_000;

/** A game nobody has yet judged, and what its glass was last given to show. */
function heldShown() {
  const holding = holdingOf('hunt by shoot as rail in open #3');
  assert.ok('game' in holding);
  let shown: Parameters<Held['picture']['paint']>[0] | null = null;
  const picture: Held['picture'] = {
    ...holding.picture,
    paint: (scene) => {
      shown = scene;
    },
  };
  const held: Held = {
    ...holding,
    picture,
    verdict: null,
    verdicts: new Map(),
  };
  return { held, shown: () => shown };
}

type Player = {
  balance?: number;
  isNobody?: boolean;
  /** What the world answers; `lost` for nothing. */
  answer?: Denial | null | 'lost';
};

/** A player with `balance` who has just lost a play worth `SCORE`. */
function lost({
  balance = SCORE_PRICE,
  isNobody = false,
  answer = null,
}: Player = {}) {
  const { held, shown } = heldShown();
  const { text } = held;
  const asked: Asked[] = [];
  let told = toldFrom(new Map());
  const records = recordsOf({
    ...NOBODY_SIGNED_IN,
    told: () => told,
    isSignedIn: () => !isNobody,
    purse: () => ({ balance, matchboxes: [], holdings: new Map() }),
    ask: async (command) => {
      asked.push(command);
      await setImmediate();
      if (answer === 'lost') throw new Error('Out of reach');
      if (answer !== null || command.do !== 'record') return answer;
      const row = { ...pick(command, 'who'), score: SCORE, seed: 7 };
      const of = { machine: MACHINE, text, version: LANGUAGE_VERSION };
      const entry: Entry = { about: 'scores', ...of, seq: 1, best: [row] };
      told = toldFrom(overlaid(told.ledger, [entry]));
      return null;
    },
  });
  const { play } = playSaid();
  const over: Play = {
    ...play,
    text,
    isLost: () => true,
    standing: () => ({
      status: 'lost',
      score: SCORE,
      lives: 0,
      nthRound: 1,
      ticks: 900,
      progress: 0,
      meter: null,
      time: null,
      safe: false,
      scared: false,
      fallsTo: 0,
      next: 0,
    }),
  };
  const signing = records.signing(MACHINE, held, over);
  const glass = blankGlass();
  const hold = (input: number, seconds: number): void => {
    for (let past = 0; past < seconds; past += 0.05) {
      signing?.frame(0.05, input, glass);
    }
  };
  return {
    records,
    held,
    over,
    asked,
    shown,
    signing,
    /** What the glass says under the score. */
    says: () => {
      hold(0, 0.6);
      const scene = shown();
      return scene?.show === 'asks' ? scene.says.at(-1) : null;
    },
    /** Answers yes, and signs with the letters as they stand. */
    sign: async (): Promise<void> => {
      hold(0, 0.6);
      for (const input of [
        PAD.right,
        PAD.button,
        PAD.button,
        PAD.button,
        PAD.button,
      ]) {
        hold(input, 0.05);
        hold(0, 0.05);
      }
      await setImmediate();
      await setImmediate();
    },
  };
}

describe('the score of a play', () => {
  it('is asked about with its price, and then on the table', async () => {
    const { asked, says, shown, sign, records, held } = lost();
    assert.deepEqual(records.at(MACHINE, held), []);
    assert.equal(says(), `KEEP IT FOR ${String(SCORE_PRICE)} CUBLES?`);
    await sign();
    assert.deepEqual(asked, [{ do: 'record', who: 'AAA' }]);
    assert.equal(says(), null);
    const scene = shown();
    assert.ok(scene?.show === 'scores');
    assert.deepEqual(scene.scores[0], { who: 'AAA', score: SCORE, seed: 7 });
    assert.equal(records.at(MACHINE, held).length, 1);
    assert.deepEqual(records.at('10/4.5/1', held), []);
    assert.deepEqual(records.at(MACHINE, { ...held, text: 'another' }), []);
  });

  it('is not charged for to whoever cannot pay, or is nobody', async () => {
    const poor = lost({ balance: SCORE_PRICE - 1 });
    assert.equal(poor.says(), 'IT TAKES 9 CUBLES TO KEEP IT');
    const guest = lost({ isNobody: true });
    assert.equal(guest.says(), 'SIGN IN TO KEEP A SCORE');
    await Promise.all([poor.sign(), guest.sign()]);
    assert.deepEqual([poor.asked, guest.asked], [[], []]);
  });

  it('is not asked about where it has no place, or no server can judge it', () => {
    const { records, held, over } = lost();
    const none = { ...over.standing(), score: 0 };
    const unasked: Play[] = [
      { ...over, standing: () => none },
      { ...over, isLost: () => false },
      { ...over, ticks: () => LONGEST_PLAY + 1 },
    ];
    for (const play of unasked) {
      assert.equal(records.signing(MACHINE, held, play), null);
    }
  });

  it('says why the world would not have it', async () => {
    const { says, sign } = lost({ answer: 'no-place' });
    await sign();
    assert.equal(says(), 'BETTER SCORES CAME FIRST');
  });

  it('may be tried again where the world was not there, or has lost the play', async () => {
    const tries = [lost({ answer: 'lost' }), lost({ answer: 'nothing-there' })];
    await Promise.all(tries.map(async ({ sign }) => sign()));
    for (const { says } of tries) assert.equal(says(), 'NO ANSWER: TRY AGAIN');
  });
});
