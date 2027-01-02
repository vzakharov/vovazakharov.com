/**
 * Has a player lose at an arcade machine in the browser, against the cube's
 * Worker on this machine, and put the score on it: the glass asks, one answer
 * has the cubles go, and the machine's table has it under their initials. What
 * the ledger then says is held against the page's own presses, played over
 * here. In the cube they then play once more and get up in the middle, which
 * the glass has them wait with until it is answered. On `/cube/arcade` they
 * lose at the same game, whose table there is another, and find the score on it
 * when they open the page anew, signed in or out; signed in, both scores are
 * listed among their games.
 *
 *   pnpm rehearse:score                 # frames to tmp/cube/score/
 *   pnpm rehearse:score --out <dir>     # frames there instead
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';

import { pick } from '@/kernel/shared/lib/collections';

import {
  type Outcome,
  outcomeOf,
  type Replay,
  TICKS,
} from '@/arcade/entities/game';

import {
  ARCADE_KEY,
  type Entry,
  SCORE_PRICE,
  shownId,
} from '@/cube/shared/backend-protocol';

import {
  framesIn,
  FROM,
  isSo,
  once,
  playedFor,
  reads,
  SLOWED,
} from './lib/rehearsal-cues';
import { entriesOf } from './lib/rehearsal-heard';
import type { PlayerPage } from './lib/rehearsal-page';
import { rehearsed } from './lib/rehearsal-rig';

import { BEFORE_GLASS, cabinetOf, standing } from '@/cube/scripts/lib/cabinets';
import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = framesIn('score');

/** A machine whose shooter is lost in seconds by whoever only holds the button, mostly with something to show for it. */
const CABINET = cabinetOf(10, 1);

/** Seconds of a play in which whoever only holds the button has scored, and lost. */
const DONE_WITHIN_S = 120;

/** Plays of which one surely comes to a score. */
const PLAYS = 10;

/** The world's milliseconds in which a game surely has a tick that sees what a key does. */
const SEEN_MS = (3 * 1000) / TICKS;

type Scores = Extract<Entry, { about: 'scores' }>;

/** Page source: whether one button says all of `said`. */
const onButton = (...said: string[]): string =>
  `[...document.querySelectorAll('button')].some(({ textContent }) =>
    ${JSON.stringify(said)}.every((what) => textContent.includes(what)))`;

/** The play `page` has told the world of last; null before the first. */
async function lastPlay(page: PlayerPage): Promise<Replay | null> {
  const sat = await page.sat();
  const from = sat.findLastIndex(({ seat }) => seat === 'coin');
  const coin = sat[from];
  if (coin?.seat !== 'coin') return null;
  const words = sat.slice(from).filter((said) => said.seat === 'press');
  return {
    ...pick(coin, 'text', 'seed'),
    presses: words.flatMap(({ presses }) => presses),
    ticks: words.at(-1)?.until ?? 0,
  };
}

/** What the play `page` has told the world of last has come to. */
async function lastOutcome(page: PlayerPage): Promise<Outcome | null> {
  const replay = await lastPlay(page);
  return replay && outcomeOf(replay);
}

/** How the player is done with a play that has come to something, `ends` ending one that goes on. */
type Way = {
  isDone: (outcome: Outcome) => boolean;
  ends?: (page: PlayerPage) => Promise<void>;
};

const LOSING: Way = { isDone: ({ isLost }) => isLost };

const GETTING_UP: Way = {
  isDone: ({ score, isLost }) => score > 0 || isLost,
  ends: async (page) => page.press('KeyE'),
};

await rehearsed(async ({ hurry, paced, player, worldNow }) => {
  await hurry(FROM, 1);
  const page = await player();
  await page.standAt(standing(CABINET, BEFORE_GLASS));

  /** How fast the world goes for the page that is open. */
  let pace = paced(SLOWED);
  const passed = async (ms: number): Promise<void> =>
    playedFor(page, worldNow, ms);
  /** Resolves once the game has seen what was just done to a key: frames alone may go by between two of its ticks. */
  const seen = async (): Promise<unknown> =>
    Promise.all([page.drawn(5), passed(SEEN_MS)]);
  /** Resolves once the glass heeds the button, which it does not at first when it asks or tells something new. */
  const heeded = async (): Promise<void> => passed(1000);
  const tap = async (key: string): Promise<void> => {
    await page.hold(key);
    await seen();
    await page.release(key);
    await seen();
  };
  const shoot = async (what: string): Promise<void> => {
    await hurry(worldNow(), 0);
    await page.drawn(3);
    await page.shoot(path.join(FRAMES, `score-${what}.jpg`));
    await hurry(worldNow(), pace);
  };
  const pocket = async () => {
    const own = (await entriesOf(page)).findLast(
      (entry) => entry.about === 'player',
    );
    assert.ok(own !== undefined);
    return own;
  };

  /** Resolves once the play that is on is done with, with what it has come to. */
  const done = async (
    isDone: Way['isDone'],
    looks = DONE_WITHIN_S,
  ): Promise<Outcome> => {
    assert.ok(looks > 0, 'The play came to nothing');
    await passed(1000);
    const outcome = await lastOutcome(page);
    return outcome !== null && isDone(outcome)
      ? outcome
      : done(isDone, looks - 1);
  };
  /** Resolves once the end of the play is off the glass: its ticks run on until then. */
  const over = async (): Promise<void> =>
    once(async () => {
      const ran = (await lastPlay(page))?.ticks;
      await passed(500);
      return (await lastPlay(page))?.ticks === ran;
    }, 'The end of the play stays on the glass');
  /** Plays until a play comes to a score with a place on the machine. */
  const listed = async (
    isDone: Way['isDone'],
    plays = PLAYS,
  ): Promise<void> => {
    assert.ok(plays > 0, 'No play came to a score');
    // A coin in it, the card put away, and the button held from there on.
    await tap('Space');
    await tap('Space');
    await page.hold('Space');
    const { score } = await done(isDone);
    await page.release('Space');
    if (score > 0) return;
    // A coin is taken only once the lost play is off the glass. Pressed sooner,
    // the button held next would put the card away, and not one shot be fired.
    await over();
    await listed(isDone, plays - 1);
  };

  /** Plays at the machine they are at until they are done with it, and puts the score on it; answers with what the table then says. */
  const recorded = async (
    where: string,
    { isDone, ends }: Way,
  ): Promise<Scores> => {
    await listed(isDone);
    await ends?.(page);
    await hurry(worldNow(), pace);
    await over();
    const outcome = await lastOutcome(page);
    const seed = (await lastPlay(page))?.seed;
    assert.ok(outcome !== null && seed !== undefined);
    const { score, isLost } = outcome;
    say(`${isLost ? 'Lost' : 'Got up'} with ${String(score)}`);
    await shoot(`${where}-asks`);

    const { player: id, balance } = await pocket();
    const ofTheirs = async () =>
      (await entriesOf(page)).findLast(
        (entry) =>
          entry.about === 'scores' &&
          entry.best.some((best) => best.seed === seed),
      );
    await heeded();
    await inTurn(['KeyD', 'Space'], tap);
    await once(
      async () => (await ofTheirs()) !== undefined,
      'The score was never recorded',
    );
    await page.drawn(3);
    await shoot(`${where}-table`);
    await heeded();

    const entry = await ofTheirs();
    assert.ok(entry?.about === 'scores');
    const theirOwn = entry.best.filter((best) => best.seed === seed);
    assert.deepEqual(theirOwn, [{ player: id, score, seed }]);
    assert.equal((await pocket()).balance, balance - SCORE_PRICE);
    say(
      `They have ${String(score)} on ${entry.machine}, for ${String(SCORE_PRICE)} cubles`,
    );
    return entry;
  };

  await reads(page, 'to play');
  await page.press('KeyE');
  await once(async () => (await lastPlay(page)) !== null, 'No play ever began');
  const { text } = await recorded('cube', LOSING);
  await tap('Space');
  await recorded('cube-got-up', GETTING_UP);
  await tap('Space');
  await once(
    async () => (await page.sat()).at(-1)?.seat === 'leave',
    'They never get up',
  );

  // It asks nothing of a GPU, so its frames come as fast here as anywhere.
  pace = 1;
  await hurry(worldNow(), pace);
  const address = `/cube/arcade#${encodeURIComponent(text)}`;
  await page.open(address);
  await once(async () => {
    await tap('Space');
    return (await lastPlay(page)) !== null;
  }, 'No play ever began on /cube/arcade');
  const there = await recorded('arcade', LOSING);
  assert.deepEqual(pick(there, 'machine', 'text'), {
    machine: ARCADE_KEY,
    text,
  });

  /** Opens the page anew as `who`, and finds the score there. */
  const foundAnew = async (who: 'player' | 'guest'): Promise<void> => {
    await page.open(address, who === 'guest');
    const found = (await entriesOf(page)).filter(
      (entry) => entry.about === 'scores' && entry.machine === ARCADE_KEY,
    );
    assert.deepEqual(found, [there]);
    await shoot(`arcade-anew-${who}`);
    say(`The ${who} finds it there when they open the page anew`);
  };
  await foundAnew('player');
  const { balance } = await pocket();
  const corner = onButton(shownId(page.id), String(balance));
  assert.ok(await isSo(page, corner), 'The corner does not say who they are');
  await page.click('Your games');
  await inTurn(['Floor 10', 'Arcade'], async (where) =>
    once(
      async () => isSo(page, onButton(where, '1st')),
      `Their games say nothing of: ${where}`,
    ),
  );
  await shoot('arcade-own');
  say('Their games list both scores');
  await foundAnew('guest');
  const out = onButton('Sign in');
  assert.ok(await isSo(page, out), 'The guest is signed in');
});
