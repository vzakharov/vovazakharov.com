import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chanceAt } from '@/arcade/shared/chance';
import { LISTED } from '@/arcade/shared/scores';
import {
  completeScript,
  LANGUAGE_VERSION,
  type Log,
  outcomeOf,
  readScript,
  spellScript,
} from '@/arcade/entities/game';

import { type Denial, LONGEST_PLAY } from '@/cube/shared/backend-protocol';
import { roomKey, SCORE_PRICE } from '@/cube/entities/world';

import {
  deathIn,
  DEEP,
  FIRST_GIFT,
  idOf,
  ownerOf,
  type Page,
  standing,
} from './world.test-kit';

const MACHINE = `${roomKey(DEEP)}/0`;
const TAKE = { seat: 'take', machine: MACHINE } as const;

/** The game played here, as the grammar spells it. */
const TEXT = ((): string => {
  const said = readScript('hunt by shoot against hunters as walk in open #3');
  const script = completeScript(said);
  assert.ok('acts' in script);
  return spellScript(script);
})();

/** A minute of whatever came to hand, a new thing every seven ticks. */
const PRESSES = Array.from(
  { length: 257 },
  (_, nth) => (nth === 0 ? 0 : 7 * 32) + Math.floor(chanceAt(11, nth) * 31) + 1,
);

/** The play from `seed` by those presses, which is lost long before so many `ticks`. */
const logOf = (seed: number, ticks = 1800): Log => ({
  text: TEXT,
  seed,
  presses: PRESSES,
  ticks,
});

/** What the play from `seed` comes to, for whoever has not taken the server's word. */
function scoreOf(seed: number): number {
  const going = outcomeOf(logOf(seed));
  for (;;) {
    const { done, value } = going.next();
    if (done !== true) continue;
    assert.ok(value?.isLost === true);
    return value.score;
  }
}

/** Plays that came to something, the best first. */
const PLAYS = Array.from({ length: 24 }, (_, seed) => ({
  seed,
  score: scoreOf(seed),
}))
  .filter(({ score }) => score > 0)
  .toSorted((one, other) => other.score - one.score);

const record = { do: 'record', who: 'VOV' } as const;

/** Has the player of `page` play `log` at the machine they sit at, and ask for its score to be recorded. */
async function recordedBy(
  page: Page,
  { text, seed, presses, ticks }: Log,
  who: string = record.who,
): Promise<Denial | null> {
  // Said in one breath, so that another's play may be asked about before this is answered.
  const said = [
    page.sit({ seat: 'coin', text, seed }),
    page.sit({ seat: 'press', presses: [...presses], until: ticks }),
  ];
  const denied = page.ask({ ...record, who });
  await Promise.all(said);
  return denied;
}

/** `page`, its player at a machine. */
async function atMachine(page: Page): Promise<Page> {
  await page.stand(DEEP);
  await page.sit(TAKE);
  return page;
}

/** A world, a player at a machine in it, and the scores recorded there. */
async function seated() {
  const world = standing();
  const page = await atMachine(await world.signedIn(idOf(1)));
  const recorded = () =>
    world.entries().filter((entry) => entry.about === 'scores');
  return { ...world, player: page, recorded };
}

const [first] = PLAYS;
assert.ok(first !== undefined);
const { score, seed } = first;

describe('recording a score', () => {
  it('costs its price, and puts what the presses come to on the machine', async () => {
    const { player: page, signedIn, recorded } = await seated();
    const other = await signedIn(idOf(2));
    assert.equal(await recordedBy(page, logOf(seed)), null);
    assert.equal(page.balance(), FIRST_GIFT - SCORE_PRICE);
    const [entry, ...more] = recorded();
    assert.deepEqual(more, []);
    // Nothing in it says whose it is but the letters.
    assert.deepEqual(entry, {
      seq: entry?.seq,
      about: 'scores',
      machine: MACHINE,
      text: TEXT,
      version: LANGUAGE_VERSION,
      best: [{ who: 'VOV', score, seed }],
    });
    assert.deepEqual(other.news('entries').at(-1)?.entries, [entry]);
  });

  it('is paid for once, however often it is asked for', async () => {
    const { player: page, signedIn, recorded } = await seated();
    await recordedBy(page, logOf(seed));
    // As a page does whose connection was lost before it heard.
    assert.equal(await recordedBy(page, logOf(seed), 'ABC'), null);
    assert.equal(page.balance(), FIRST_GIFT - SCORE_PRICE);
    await page.sit({ seat: 'leave' });
    // Whoever watched has all the presses, and gets nothing by them.
    const other = await atMachine(await signedIn(idOf(2)));
    assert.equal(await recordedBy(other, logOf(seed), 'ABC'), null);
    assert.equal(other.balance(), FIRST_GIFT);
    assert.deepEqual(
      recorded().map(({ best }) => best.map(({ who }) => who)),
      [['VOV']],
    );
  });

  it('is refused, and nobody charged, where nothing came of the play', async () => {
    const { player: page, recorded } = await seated();
    assert.equal(await page.ask(record), 'nothing-there');
    const denied = await Promise.all(
      [
        { ...logOf(seed), presses: [] },
        logOf(seed, 60),
        { ...logOf(seed), text: `${TEXT} indeed` },
      ].map(async (log) => recordedBy(page, log)),
    );
    assert.deepEqual(denied, ['no-score', 'no-score', 'no-score']);
    assert.equal(page.balance(), FIRST_GIFT);
    assert.deepEqual(recorded(), []);
  });

  it('takes an account', async () => {
    const guest = await atMachine(standing().page());
    assert.equal(await recordedBy(guest, logOf(seed)), 'signed-out');
  });

  it('takes the price of it on them, and none of what is short of that', async () => {
    const world = standing();
    const left = SCORE_PRICE - 1;
    const page = await atMachine(await ownerOf(world, idOf(1), left));
    assert.equal(await recordedBy(page, logOf(seed)), 'short');
    assert.equal(page.balance(), left);
  });

  it('is not for the dead', async () => {
    const { player: page, being, recorded } = await seated();
    being(({ kill }) => {
      kill(idOf(1), deathIn(DEEP));
    });
    assert.equal(await recordedBy(page, logOf(seed)), 'dead');
    assert.deepEqual(recorded(), []);
  });

  it('has a place for the best alone', async () => {
    const { player: page, recorded } = await seated();
    const best = PLAYS.slice(0, LISTED);
    const last = PLAYS.at(-1);
    assert.ok(last !== undefined && last.score < (best.at(-1)?.score ?? 0));
    await Promise.all(
      best.toReversed().map(async (play) => recordedBy(page, logOf(play.seed))),
    );
    const paid = FIRST_GIFT - LISTED * SCORE_PRICE;
    assert.equal(page.balance(), paid);
    assert.equal(await recordedBy(page, logOf(last.seed)), 'no-place');
    assert.equal(page.balance(), paid);
    assert.deepEqual(
      recorded().map((entry) => entry.best.map((row) => row.score)),
      [best.map((row) => row.score)],
    );
  });

  it('has no more judged than there was time to play', async () => {
    const { player: page, clock } = await seated();
    const [, second, third] = PLAYS;
    assert.ok(second !== undefined && third !== undefined);
    const long = LONGEST_PLAY - 1;
    assert.equal(await recordedBy(page, logOf(seed, long)), null);
    const more = logOf(second.seed, long);
    assert.equal(await recordedBy(page, more), 'no-score');
    clock.now += 3_600_000;
    assert.equal(await recordedBy(page, more), null);
    assert.equal(page.balance(), FIRST_GIFT - 2 * SCORE_PRICE);
  });
});
