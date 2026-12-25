import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { pick } from '@/kernel/shared/lib/collections';

import { blankGlass } from '@/arcade/shared/glass';
import { LISTED, ranked } from '@/arcade/shared/scores';
import { LANGUAGE_VERSION, PAD } from '@/arcade/entities/game';
import { type Held, holdingOf, type Play } from '@/arcade/widgets/machine';

import {
  type Asked,
  type Denial,
  LONGEST_PLAY,
  overlaid,
  type Recorded,
} from '@/cube/shared/backend-protocol';
import { SCORE_PRICE } from '@/cube/entities/world';

import { NOBODY_SIGNED_IN } from '../lib/nobody';
import { shownId } from '../lib/public-id';
import { toldFrom } from '../lib/told';
import { recordsOf } from './arcade-records';
import { MACHINE, playSaid } from './arcade-seats.test-kit';

const ANNA = 'A'.repeat(43);
const BORIS = 'B'.repeat(43);

const SCORE = 1240;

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
  /** The scores on the machine before, by Boris. */
  before?: readonly number[];
};

/** Anna, with `balance`, who has just lost a play worth `SCORE`. */
function lost({
  balance = SCORE_PRICE,
  isNobody = false,
  answer = null,
  before = [],
}: Player = {}) {
  const { held, shown } = heldShown();
  const { text } = held;
  const asked: Asked[] = [];
  const { play } = playSaid();
  const theirs = before.map((score, nth) => ({
    player: BORIS,
    score,
    seed: play.seed + nth + 1,
  }));
  /** What the world tells once the machine has `best` on it. */
  const tellingOf = (best: Recorded[], seq: number) => {
    const of = { machine: MACHINE, text, version: LANGUAGE_VERSION };
    return toldFrom(
      overlaid(new Map(), [{ about: 'scores', ...of, seq, best }]),
    );
  };
  let told = tellingOf(theirs, 1);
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
      const mine = { ...pick(play, 'seed'), player: ANNA, score: SCORE };
      told = tellingOf(ranked([...theirs, mine]), 2);
      return null;
    },
  });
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
      rank: null,
      lap: null,
    }),
  };
  const recording = records.recording(MACHINE, held, over);
  const glass = blankGlass();
  const hold = (input: number, seconds: number): void => {
    for (let past = 0; past < seconds; past += 0.05) {
      recording?.frame(0.05, input, glass);
    }
  };
  return {
    records,
    held,
    over,
    asked,
    shown,
    recording,
    /** What the glass says under the score. */
    says: () => {
      hold(0, 0.6);
      const scene = shown();
      return scene?.show === 'asks' ? scene.says.at(-1) : null;
    },
    /** Answers yes. */
    keep: async (): Promise<void> => {
      hold(0, 0.6);
      for (const input of [PAD.right, PAD.button]) {
        hold(input, 0.05);
        hold(0, 0.05);
      }
      await setImmediate();
      await setImmediate();
    },
  };
}

describe('the score of a play', () => {
  it('is asked about with its price, and then on the table under its player’s name', async () => {
    const { asked, says, shown, keep, records, held } = lost({
      before: [2000, SCORE],
    });
    assert.equal(says(), `KEEP IT FOR ${String(SCORE_PRICE)} CUBLES?`);
    await keep();
    assert.deepEqual(asked, [{ do: 'record' }]);
    assert.equal(says(), null);
    const scene = shown();
    assert.ok(scene?.show === 'scores');
    const [anna, boris] = [ANNA, BORIS].map((id) => shownId(id));
    assert.deepEqual(scene.scores, [
      { who: boris, score: 2000 },
      { who: boris, score: SCORE },
      { who: anna, score: SCORE },
    ]);
    // Their own row, and not another's worth as much.
    assert.equal(scene.own, 2);
    assert.deepEqual(records.at(MACHINE, held), scene.scores);
    assert.deepEqual(records.at('10/4.5/1', held), []);
    assert.deepEqual(records.at(MACHINE, { ...held, text: 'another' }), []);
  });

  it('is not charged for to whoever cannot pay, or is nobody', async () => {
    const poor = lost({ balance: SCORE_PRICE - 1 });
    assert.equal(poor.says(), 'IT TAKES 9 CUBLES TO KEEP IT');
    const guest = lost({ isNobody: true });
    assert.equal(guest.says(), 'SIGN IN TO KEEP A SCORE');
    await Promise.all([poor.keep(), guest.keep()]);
    assert.deepEqual([poor.asked, guest.asked], [[], []]);
  });

  it('is not asked about where it has no place, or no server can judge it', () => {
    const better = Array.from({ length: LISTED }, () => SCORE);
    assert.equal(lost({ before: better }).recording, null);
    const { records, held, over } = lost();
    const none = { ...over.standing(), score: 0 };
    const unasked: Play[] = [
      { ...over, standing: () => none },
      { ...over, isLost: () => false },
      { ...over, ticks: () => LONGEST_PLAY + 1 },
    ];
    for (const play of unasked) {
      assert.equal(records.recording(MACHINE, held, play), null);
    }
  });

  it('says why the world would not have it', async () => {
    const { says, keep } = lost({ answer: 'no-place' });
    await keep();
    assert.equal(says(), 'BETTER SCORES CAME FIRST');
  });

  it('may be tried again where the world was not there, or has lost the play', async () => {
    const tries = [lost({ answer: 'lost' }), lost({ answer: 'nothing-there' })];
    await Promise.all(tries.map(async ({ keep }) => keep()));
    for (const { says } of tries) assert.equal(says(), 'NO ANSWER: TRY AGAIN');
  });
});
