/**
 * Has a player lose at an arcade machine in the browser, against the cube's
 * Worker on this machine, and put the score on it: the glass asks, the stick and
 * button sign, the cubles go, and the machine's table has it. What the ledger
 * then says is held against the page's own presses, played over here.
 *
 *   pnpm rehearse:score                 # frames to tmp/cube/score/
 *   pnpm rehearse:score --out <dir>     # frames there instead
 *   pnpm rehearse:score --gl            # where every frame comes out black
 *
 * It takes ports 3000 and 8787, as `rehearse-cube.ts` does.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { pick } from '@/kernel/shared/lib/collections';

import { type Log, outcomeOf } from '@/arcade/entities/game';

import { SCORE_PRICE } from '@/cube/entities/world';

import { framesIn, FROM, once } from './lib/rehearsal-cues';
import { entered, entriesOf } from './lib/rehearsal-heard';
import { type PlayerPage, rehearsed } from './lib/rehearsal-rig';

import { cabinetOf, standing } from '@/cube/scripts/lib/cabinets';
import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = framesIn('score');

/** A machine whose shooter is lost in seconds by whoever only holds the button, mostly with something to show for it. */
const CABINET = cabinetOf(10, 1);

/** What its own table asks for a place, and a little more. */
const WORTH = 100;

/** How fast the world goes while the glass waits for an answer: a frame takes a machine with no GPU so long. */
const SLOWED = 0.15;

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
    until: words.at(-1)?.until ?? 0,
  };
}

/** What `log` was lost with; null where it is not lost. */
function lostWith(log: Log): number | null {
  const going = outcomeOf(log);
  let step = going.next();
  while (step.done !== true) step = going.next();
  return step.value?.isLost === true ? step.value.score : null;
}

await rehearsed(async ({ hurry, player, worldNow }) => {
  await hurry(FROM, 1);
  const page = await player();
  await page.standAt(standing(CABINET, 0.34));

  const tap = async (key: string): Promise<void> => {
    await page.hold(key);
    await page.drawn(2);
    await page.release(key);
    await page.drawn(2);
  };
  const shoot = async (what: string): Promise<void> => {
    await hurry(worldNow(), 0);
    await page.drawn(3);
    await page.shoot(path.join(FRAMES, `score-${what}.jpg`));
    await hurry(worldNow(), SLOWED);
  };
  const balance = async (): Promise<number> => {
    const pockets = (await entriesOf(page)).filter(
      (entry) => entry.about === 'player',
    );
    return pockets.at(-1)?.balance ?? 0;
  };

  /** Resolves once the play that is on is lost, with its seed and its score. */
  const lost = async (): Promise<{ seed: number; score: number }> => {
    await once(async () => {
      await sleep(1000);
      const log = await lastPlay(page);
      return log !== null && lostWith(log) !== null;
    }, 'The play was never lost');
    const log = await lastPlay(page);
    assert.ok(log !== null);
    const score = lostWith(log);
    assert.ok(score !== null);
    say(`Lost with ${String(score)}`);
    return { ...pick(log, 'seed'), score };
  };
  /** Plays until a play comes to a score with a place on the machine. */
  const listed = async (): Promise<Awaited<ReturnType<typeof lost>>> => {
    // A coin in it, the card put away, and the button held from there on.
    await tap('Space');
    await tap('Space');
    await page.hold('Space');
    const play = await lost();
    await page.release('Space');
    return play.score >= WORTH ? play : listed();
  };

  await page.press('KeyE');
  await once(async () => (await lastPlay(page)) !== null, 'No play ever began');
  const { seed, score } = await listed();
  await hurry(worldNow(), SLOWED);
  // The play runs on for as long as its end is on the glass, and no longer.
  await once(async () => {
    const ran = (await lastPlay(page))?.until;
    await sleep(1500 / SLOWED);
    return (await lastPlay(page))?.until === ran;
  }, 'The end of the play stays on the glass');
  await shoot('asks');

  const had = await balance();
  await inTurn(['KeyD', 'Space', 'KeyW', 'Space', 'Space', 'KeyS'], tap);
  await shoot('signs');
  await tap('Space');
  await entered(
    page,
    ({ about }) => about === 'scores',
    'The score was never recorded',
  );
  await page.drawn(3);
  await shoot('table');

  const entry = (await entriesOf(page)).find(({ about }) => about === 'scores');
  assert.ok(entry?.about === 'scores');
  assert.deepEqual(entry.best, [{ who: 'BA!', score, seed }]);
  assert.equal(await balance(), had - SCORE_PRICE);
  say(
    `BA! has ${String(score)} on ${entry.machine}, for ${String(SCORE_PRICE)} cubles`,
  );
});
