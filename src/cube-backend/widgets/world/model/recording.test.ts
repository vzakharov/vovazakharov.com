import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chanceAt } from '@/dice/shared/roll';

import { LISTED } from '@/arcade/shared/scores';
import { finished } from '@/arcade/shared/steps';
import {
  completeScript,
  LANGUAGE_VERSION,
  type Outcome,
  outcomeOf,
  readScript,
  type Replay,
  spellScript,
} from '@/arcade/entities/game';

import {
  ARCADE_KEY,
  type Denial,
  LONGEST_PLAY,
  SCORE_PRICE,
  thingOf,
} from '@/cube/shared/backend-protocol';
import { roomKey } from '@/cube/entities/world';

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
const replayOf = (seed: number, ticks = 1800): Replay => ({
  text: TEXT,
  seed,
  presses: PRESSES,
  ticks,
});

/** What `replay` comes to, for whoever has not taken the server's word. */
function outcomeFor(replay: Replay): Outcome {
  const outcome = finished(outcomeOf(replay));
  assert.ok(outcome !== null);
  return outcome;
}

/** What the play from `seed` is lost with. */
function scoreOf(seed: number): number {
  const { isLost, score } = outcomeFor(replayOf(seed));
  assert.ok(isLost);
  return score;
}

/** Plays that came to something, the best first. */
const PLAYS = Array.from({ length: 24 }, (_, seed) => ({
  seed,
  score: scoreOf(seed),
}))
  .filter(({ score }) => score > 0)
  .toSorted((one, other) => other.score - one.score);

const record = { do: 'record' } as const;

/** Has the player of `page` play `replay` at the machine they sit at, and ask for its score to be recorded. */
async function recordedBy(
  page: Page,
  { text, seed, presses, ticks }: Replay,
): Promise<Denial | null> {
  // Said in one breath, so that another's play may be asked about before this is answered.
  const said = [
    page.sit({ seat: 'coin', text, seed }),
    page.sit({ seat: 'press', presses: [...presses], until: ticks }),
  ];
  const denied = page.ask(record);
  await Promise.all(said);
  return denied;
}

/** `page`, its player at the machine in `DEEP`. */
async function atMachine(page: Page): Promise<Page> {
  await page.stand(DEEP);
  await page.sit({ seat: 'take', machine: MACHINE });
  return page;
}

/** `page`, its player at the arcade. */
async function atArcade(page: Page): Promise<Page> {
  await page.sit({ seat: 'take', machine: ARCADE_KEY });
  return page;
}

/** A world, a player `sat` somewhere to play, and the scores recorded there. */
async function seated(sat: typeof atMachine) {
  const world = standing();
  const page = await sat(await world.signedIn(idOf(1)));
  const recorded = () =>
    world.entries().filter((entry) => entry.about === 'scores');
  return { ...world, player: page, recorded };
}

const [first] = PLAYS;
assert.ok(first !== undefined);
const { score, seed } = first;

const PLACES = {
  'in a room': { machine: MACHINE, sat: atMachine },
  'at the arcade': { machine: ARCADE_KEY, sat: atArcade },
};

for (const [where, { machine, sat }] of Object.entries(PLACES)) {
  describe(`recording a score ${where}`, () => {
    it('costs its price, and puts what the presses come to on the machine', async () => {
      const { player: page, signedIn, recorded } = await seated(sat);
      const other = await signedIn(idOf(2));
      assert.equal(await recordedBy(page, replayOf(seed)), null);
      assert.equal(page.balance(), FIRST_GIFT - SCORE_PRICE);
      const [entry, ...more] = recorded();
      assert.deepEqual(more, []);
      assert.deepEqual(entry, {
        seq: entry?.seq,
        about: 'scores',
        machine,
        text: TEXT,
        version: LANGUAGE_VERSION,
        best: [{ player: idOf(1), score, seed }],
      });
      assert.deepEqual(other.news('entries').at(-1)?.entries, [entry]);
    });

    it('is paid for once, however often it is asked for', async () => {
      const { player: page, signedIn, recorded } = await seated(sat);
      await recordedBy(page, replayOf(seed));
      // As a page does whose connection was lost before it heard.
      assert.equal(await recordedBy(page, replayOf(seed)), null);
      assert.equal(page.balance(), FIRST_GIFT - SCORE_PRICE);
      await page.sit({ seat: 'leave' });
      // Whoever watched has all the presses, and gets nothing by them.
      const other = await sat(await signedIn(idOf(2)));
      assert.equal(await recordedBy(other, replayOf(seed)), null);
      assert.equal(other.balance(), FIRST_GIFT);
      assert.deepEqual(
        recorded().map(({ best }) => best.map(({ player }) => player)),
        [[idOf(1)]],
      );
    });

    it('is refused, and nobody charged, where nothing came of the play', async () => {
      const { player: page, recorded } = await seated(sat);
      assert.equal(await page.ask(record), 'nothing-there');
      const denied = await Promise.all(
        [
          { ...replayOf(seed), presses: [] },
          replayOf(seed, 60),
          { ...replayOf(seed), text: `${TEXT} indeed` },
        ].map(async (replay) => recordedBy(page, replay)),
      );
      assert.deepEqual(denied, ['no-score', 'no-score', 'no-score']);
      assert.equal(page.balance(), FIRST_GIFT);
      assert.deepEqual(recorded(), []);
    });

    it('is what they had where they got up from a game not lost', async () => {
      const { player: page, recorded } = await seated(sat);
      const gotUpAt = Array.from({ length: 30 }, (_, nth) => 60 * nth);
      const left = gotUpAt
        .map((ticks) => replayOf(seed, ticks))
        .find((replay) => outcomeFor(replay).score > 0);
      assert.ok(left !== undefined);
      const { isLost, score: had } = outcomeFor(left);
      assert.ok(!isLost && had < score);
      assert.equal(await recordedBy(page, left), null);
      assert.deepEqual(
        recorded().map(({ best }) => best),
        [[{ player: idOf(1), score: had, seed }]],
      );
    });

    it('takes an account', async () => {
      const guest = await sat(standing().page());
      assert.equal(await recordedBy(guest, replayOf(seed)), 'signed-out');
    });

    it('takes the price of it on them, and none of what is short of that', async () => {
      const world = standing();
      const left = SCORE_PRICE - 1;
      await ownerOf(world, idOf(1), left);
      const page = await sat(await world.signedIn(idOf(1)));
      assert.equal(await recordedBy(page, replayOf(seed)), 'short');
      assert.equal(page.balance(), left);
    });

    it('is not for the dead', async () => {
      const { player: page, being, recorded } = await seated(sat);
      being(({ kill }) => {
        kill(idOf(1), deathIn(DEEP));
      });
      assert.equal(await recordedBy(page, replayOf(seed)), 'dead');
      assert.deepEqual(recorded(), []);
    });

    it('has a place for as many as a table has, and then for the best alone', async () => {
      const { player: page, recorded } = await seated(sat);
      const best = PLAYS.slice(0, LISTED);
      const last = PLAYS.at(-1);
      assert.ok(last !== undefined && last.score < (best.at(-1)?.score ?? 0));
      await Promise.all(
        best
          .toReversed()
          .map(async (play) => recordedBy(page, replayOf(play.seed))),
      );
      const paid = FIRST_GIFT - LISTED * SCORE_PRICE;
      assert.equal(page.balance(), paid);
      assert.equal(await recordedBy(page, replayOf(last.seed)), 'no-place');
      assert.equal(page.balance(), paid);
      assert.deepEqual(
        recorded().map((entry) => entry.best.map((row) => row.score)),
        [best.map((row) => row.score)],
      );
    });

    it('has no more judged than there was time to play', async () => {
      const { player: page, clock } = await seated(sat);
      const [, second, third] = PLAYS;
      assert.ok(second !== undefined && third !== undefined);
      const long = LONGEST_PLAY - 1;
      assert.equal(await recordedBy(page, replayOf(seed, long)), null);
      const more = replayOf(second.seed, long);
      assert.equal(await recordedBy(page, more), 'no-score');
      clock.now += 3_600_000;
      assert.equal(await recordedBy(page, more), null);
      assert.equal(page.balance(), FIRST_GIFT - 2 * SCORE_PRICE);
    });
  });
}

describe('a score of the arcade, and one of a machine in a room', () => {
  it('are on tables of their own, though the game is one', async () => {
    const { player: page, signedIn, recorded } = await seated(atArcade);
    const other = await atMachine(await signedIn(idOf(2)));
    const [, second] = PLAYS;
    assert.ok(second !== undefined);
    assert.equal(await recordedBy(page, replayOf(seed)), null);
    assert.equal(await recordedBy(other, replayOf(second.seed)), null);
    assert.deepEqual(
      recorded().map((entry) => [entry.machine, entry.text, entry.best]),
      [
        [ARCADE_KEY, TEXT, [{ player: idOf(1), score, seed }]],
        [MACHINE, TEXT, [{ player: idOf(2), ...second }]],
      ],
    );
  });

  it('are never of one play, which whoever watched it in the room has all of', async () => {
    const { player: page, signedIn, recorded } = await seated(atMachine);
    assert.equal(await recordedBy(page, replayOf(seed)), null);
    const other = await atArcade(await signedIn(idOf(2)));
    assert.equal(await recordedBy(other, replayOf(seed)), 'no-score');
    assert.equal(other.balance(), FIRST_GIFT);
    assert.deepEqual(
      recorded().map((entry) => entry.machine),
      [MACHINE],
    );
  });

  it('are never of one play, though both be asked for at once', async () => {
    const { player: page, signedIn, recorded } = await seated(atMachine);
    const other = await atArcade(await signedIn(idOf(2)));
    const denied = await Promise.all(
      [page, other].map(async (of) => recordedBy(of, replayOf(seed))),
    );
    assert.deepEqual(denied, [null, 'no-score']);
    assert.equal(other.balance(), FIRST_GIFT);
    assert.equal(recorded().length, 1);
  });

  it('are asked for where the play was had, and nowhere else', async () => {
    const { player: page, recorded } = await seated(atMachine);
    await page.sit({ seat: 'coin', text: TEXT, seed });
    await page.sit({ seat: 'press', presses: [...PRESSES], until: 1800 });
    await page.sit({ seat: 'take', machine: ARCADE_KEY });
    assert.equal(await page.ask(record), 'nothing-there');
    assert.equal(await recordedBy(page, replayOf(seed)), 'nothing-there');
    assert.deepEqual(recorded(), []);
  });
});

describe('the scores of a player who deletes their data', () => {
  it('come off the table, everybody else’s staying on it', async () => {
    const { player: page, ...world } = await seated(atArcade);
    const other = await atArcade(await world.signedIn(idOf(2)));
    const [, second] = PLAYS;
    assert.ok(second !== undefined);
    assert.equal(await recordedBy(page, replayOf(seed)), null);
    assert.equal(await recordedBy(other, replayOf(second.seed)), null);
    world.forget(idOf(1));
    const [entry, ...more] = world.recorded();
    assert.deepEqual(more, []);
    assert.deepEqual(entry?.best, [{ player: idOf(2), ...second }]);
    assert.deepEqual(other.news('entries').at(-1)?.entries, [entry]);
  });

  it('leave a table that had nobody else’s as if nobody had ever played there', async () => {
    const { player: page, ...world } = await seated(atMachine);
    const other = await world.signedIn(idOf(2));
    assert.equal(await recordedBy(page, replayOf(seed)), null);
    const table = world.recorded().map((entry) => thingOf(entry));
    world.forget(idOf(1));
    assert.deepEqual(world.recorded(), []);
    const heard = other.news('entries').at(-1)?.entries;
    assert.deepEqual(
      heard?.map((entry) => entry.about === 'undone' && entry.thing),
      table,
    );
    const [, second] = PLAYS;
    assert.ok(second !== undefined);
    await atMachine(other);
    assert.equal(await recordedBy(other, replayOf(second.seed)), null);
    assert.deepEqual(
      world.recorded().map(({ best }) => best),
      [[{ player: idOf(2), ...second }]],
    );
  });
});
