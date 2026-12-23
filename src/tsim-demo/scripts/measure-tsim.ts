/**
 * Has bots of three tastes and three skills play the game, and logs how long a
 * word takes them, for the paper on it: one JSON row a race, in the file its
 * tables are made from.
 *
 *   pnpm measure:tsim
 *
 * The same code logs the same rows, so run it again when the rules change, then
 * the paper's `report.py`. It takes a few minutes.
 */

import fs from 'node:fs';
import path from 'node:path';

import { pathHash, roll } from '@/dice/shared/roll';

import {
  advance,
  frameOf,
  newRace,
  PACE,
  play,
  type Race,
  shareOfRun,
  TICK,
  type WithTaste,
  type WithTraffic,
} from '@/tsim-demo/entities/race';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const LOG = path.join(REPO_ROOT, 'research/spiking-race/code/bots.jsonl');

const TASTES = ['busiest', 'any', 'quietest'] as const;
/** The share of the spikes in its way a bot jumps over. */
const SKILLS = [1, 0.5, 0];
const TRAFFICS = [1, 3];
const RACES = 6;

/** How long a race is played, in seconds of its own clock. */
const LONG = 120;

const share = roll.uniform(0, 1);

type Bot = WithTraffic & WithTaste & { skill: number };

const isOn = ({ phase }: Race): boolean => phase === 'on';

/** Rides one tick; `minds` is asked, once for each spike the bot would jump over, whether it does. */
function rider(race: Race, taste: Bot['taste'], minds: () => boolean) {
  let wasNear = false;
  let jumps = false;

  return () => {
    const { you } = race;
    const asked = you.eager;
    play(race, taste);
    // The bot asks to jump at every step a spike is near, and makes up its mind at the first.
    const near = you.eager > asked;
    if (near && !wasNear) jumps = minds();
    if (near && !jumps) you.eager = 0;
    wasNear = near;
    advance(race, TICK);
  };
}

function raced({ taste, skill, traffic }: Bot, number: string) {
  const race = newRace(frameOf(1100, 700, 150, 480), number, traffic);
  race.phase = 'on';
  const hash = pathHash(number);
  let met = 0;
  const ride = rider(race, taste, () => {
    met += 1;
    return share.decode(hash(`bot/${String(met)}`)) < skill;
  });
  const { you, lessons } = race;
  let steps = 0;
  let waiting = 0;
  /** The step each word was finished at. */
  const finished: number[] = [];
  while (steps * TICK < LONG && isOn(race)) {
    ride();
    steps += 1;
    waiting += you.waited > 0 ? 1 : 0;
    if (lessons.you > finished.length) finished.push(steps);
  }
  // As long as it takes on the screen, whose clock is the slower one.
  const seconds = (count: number) => (count * TICK) / PACE;

  return {
    exp: 'bots',
    taste,
    skill,
    traffic,
    race: number,
    words: lessons.you + shareOfRun(you),
    seconds: seconds(steps),
    waited: seconds(waiting),
    each: finished.map((step, i) => seconds(step - (finished[i - 1] ?? 0))),
    met,
  };
}

const rows = TRAFFICS.flatMap((traffic) =>
  SKILLS.flatMap((skill) =>
    TASTES.flatMap((taste) =>
      Array.from({ length: RACES }, (_, i) =>
        raced({ taste, skill, traffic }, String(i + 1)),
      ),
    ),
  ),
);
fs.writeFileSync(LOG, rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
process.stdout.write(
  `${path.relative(REPO_ROOT, LOG)}: ${String(rows.length)} races\n`,
);
