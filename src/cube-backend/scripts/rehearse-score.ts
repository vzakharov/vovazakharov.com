/**
 * Has a player lose at an arcade machine in the browser, against the cube's
 * Worker on this machine, and put the score on it: the glass asks, one answer
 * has the cubles go, and the machine's table has it under their name. What the
 * ledger then says is held against the page's own presses, played over here.
 * They do it in the cube and then on `/arcade`, at the same game, whose table
 * there is another, and find the score on it when they open the page anew.
 *
 *   pnpm rehearse:score                 # frames to tmp/cube/score/
 *   pnpm rehearse:score --out <dir>     # frames there instead
 *   pnpm rehearse:score --gl            # where every frame comes out black
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';

import { pick } from '@/kernel/shared/lib/collections';
import type { Seeded } from '@/kernel/shared/typings';

import type { WithScore } from '@/arcade/shared/scores';
import { finished } from '@/arcade/shared/steps';
import { type Log, outcomeOf } from '@/arcade/entities/game';

import {
  ARCADE_KEY,
  type Entry,
  SCORE_PRICE,
} from '@/cube/shared/backend-protocol';
import { shownId } from '@/cube/entities/player';

import { framesIn, FROM, isSo, once, SLOWED } from './lib/rehearsal-cues';
import { entriesOf } from './lib/rehearsal-heard';
import type { PlayerPage } from './lib/rehearsal-page';
import { rehearsed } from './lib/rehearsal-rig';

import { cabinetOf, standing } from '@/cube/scripts/lib/cabinets';
import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = framesIn('score');

/** A machine whose shooter is lost in seconds by whoever only holds the button, mostly with something to show for it. */
const CABINET = cabinetOf(10, 1);

/** The most a slow frame moves a game by, in the world's milliseconds. */
const FRAME_MS = 100;

/** Seconds of a play in which it is lost by whoever only holds the button. */
const LOST_WITHIN_S = 120;

type Scores = Extract<Entry, { about: 'scores' }>;

/** Page source: whether one button says all of `said`. */
const onButton = (...said: string[]): string =>
  `[...document.querySelectorAll('button')].some(({ textContent }) =>
    ${JSON.stringify(said)}.every((what) => textContent.includes(what)))`;

/** The play `page` has told the world of last; null before the first. */
async function lastPlay(page: PlayerPage): Promise<Log | null> {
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

/** A play once it is lost. */
type Lost = Seeded & WithScore;

/** What `log` was lost with; null where it is not lost. */
function lostWith(log: Log): number | null {
  const outcome = finished(outcomeOf(log));
  return outcome?.isLost === true ? outcome.score : null;
}

await rehearsed(async ({ hurry, player, worldNow }) => {
  await hurry(FROM, 1);
  const page = await player();
  await page.standAt(standing(CABINET, 0.34));

  /** How fast the world goes for the page that is open. */
  let pace = SLOWED;
  // Long enough for a game to have a tick with the key down, and one with it up.
  const tap = async (key: string): Promise<void> => {
    await page.hold(key);
    await page.drawn(5);
    await page.release(key);
    await page.drawn(5);
  };
  /** Resolves once a game has gone on by `ms`, of which no frame makes up for more than `FRAME_MS`. */
  const passed = async (ms: number): Promise<void> => {
    const from = worldNow();
    await page.drawn(Math.ceil(ms / FRAME_MS));
    await once(async () => {
      await page.drawn(1);
      return worldNow() >= from + ms;
    }, 'The clock stands');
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

  /** Resolves once the play that is on is lost, with its seed and its score. */
  const lost = async (looks = LOST_WITHIN_S): Promise<Lost> => {
    assert.ok(looks > 0, 'The play was never lost');
    await passed(1000);
    const log = await lastPlay(page);
    const score = log === null ? null : lostWith(log);
    if (log === null || score === null) return lost(looks - 1);
    say(`Lost with ${String(score)}`);
    return { ...pick(log, 'seed'), score };
  };
  /** Plays until a play comes to a score with a place on the machine. */
  const listed = async (): Promise<Lost> => {
    // A coin in it, the card put away, and the button held from there on.
    await tap('Space');
    await tap('Space');
    await page.hold('Space');
    const play = await lost();
    await page.release('Space');
    return play.score > 0 ? play : listed();
  };

  /** Plays at the machine they are at, and puts the score on it; answers with what the table then says. */
  const recorded = async (where: string): Promise<Scores> => {
    const { seed, score } = await listed();
    await hurry(worldNow(), pace);
    // The play runs on for as long as its end is on the glass, and no longer.
    await once(async () => {
      const ran = (await lastPlay(page))?.ticks;
      await passed(500);
      return (await lastPlay(page))?.ticks === ran;
    }, 'The end of the play stays on the glass');
    await shoot(`${where}-asks`);

    const { player: id, balance } = await pocket();
    const ofTheirs = async () =>
      (await entriesOf(page)).findLast(
        (entry) =>
          entry.about === 'scores' &&
          entry.best.some((best) => best.seed === seed),
      );
    // It hears nothing at first of whoever still hammers the button.
    await passed(1000);
    await inTurn(['KeyD', 'Space'], tap);
    await once(
      async () => (await ofTheirs()) !== undefined,
      'The score was never recorded',
    );
    await page.drawn(3);
    await shoot(`${where}-table`);

    const entry = await ofTheirs();
    assert.ok(entry?.about === 'scores');
    assert.deepEqual(entry.best, [{ player: id, score, seed }]);
    assert.equal((await pocket()).balance, balance - SCORE_PRICE);
    say(
      `They have ${String(score)} on ${entry.machine}, for ${String(SCORE_PRICE)} cubles`,
    );
    return entry;
  };

  await page.press('KeyE');
  await once(async () => (await lastPlay(page)) !== null, 'No play ever began');
  const { text } = await recorded('cube');

  // It asks nothing of a GPU, so its frames come as fast here as anywhere.
  pace = 1;
  await hurry(worldNow(), pace);
  const address = `/arcade#${encodeURIComponent(text)}`;
  await page.open(address);
  await once(async () => {
    await tap('Space');
    return (await lastPlay(page)) !== null;
  }, 'No play ever began on /arcade');
  const there = await recorded('arcade');
  assert.deepEqual(pick(there, 'machine', 'text'), {
    machine: ARCADE_KEY,
    text,
  });

  await page.open(address);
  const found = (await entriesOf(page)).filter(
    (entry) => entry.about === 'scores' && entry.machine === ARCADE_KEY,
  );
  assert.deepEqual(found, [there]);
  const { balance } = await pocket();
  const corner = onButton(shownId(page.id), String(balance));
  assert.ok(await isSo(page, corner), 'The corner does not say who they are');
  await shoot('arcade-anew');
  say('They find it there when they open the page anew');
});
