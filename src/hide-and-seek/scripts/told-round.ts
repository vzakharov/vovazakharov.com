/**
 * Plays a round of "Hide and seek" again from its text, and says second by
 * second where its player was and what each revenant did: the room it was in,
 * whether it came or hid, and where it was going. A door ahead of it is the
 * one it means to leave its floor by.
 *
 * Usage: pnpm hide-and-seek:told <file with the text, - for the standard input> [<from second>] [<to second>]
 */
import { readFileSync } from 'node:fs';

import { type Room, roomAt, roomKey, roomNumber } from '@/cube/entities/world';

import { endOf, type Life, sampled } from '@/cube-backend/features/beings';

import {
  filmOf,
  type Moment,
  readTake,
  type Take,
  TICK_MS,
} from '@/hide-and-seek/widgets/round';

import { said } from '@/cube-backend/scripts/lib/simulated';

/** The round `file` holds. */
function readFrom(file: string): Take {
  const take = readTake(readFileSync(file === '-' ? 0 : file, 'utf8'));
  if (take === null) throw new Error(`${file} holds no whole round`);
  return take;
}

const [file = '-', from = '0', to = 'Infinity'] = process.argv.slice(2);
const round = readFrom(file);
/** When its player started. */
const startedAt = round.movesFrom + round.waited * TICK_MS;

/** `room` as the page names it, and as the code does. */
const named = (room: Room): string =>
  `#${roomNumber(room).toLocaleString('en')} on ${room.n} (${roomKey(room)})`;

/** Seconds longer than which a being is only waiting for its player to move. */
const LONG = 3600;

const DOES = {
  look: 'and will look about',
  through: 'and out by the portal there',
  douse: 'into the water there',
  hunt: 'and out of the water',
  home: 'and then home',
  stand: 'to stand there',
  settle: 'to be a mannequin again',
} as const;

function doing({ id, being, hides, plan }: Life, now: number): string {
  const { course, next } = plan;
  const at = roomAt(sampled(course, now).room);
  const ends = endOf(course);
  const goal = roomAt(sampled(course, ends).room);
  const isThere = roomKey(at) === roomKey(goal);
  const goes = isThere ? 'stays' : `goes to ${named(goal)}`;
  const left = Math.max(0, (ends - now) / 1000);
  const isWaiting = left > LONG;
  const role = being.state === 'hunting' ? '' : ` ${being.state}`;
  return `  ${id}${role} ${hides ? 'hides' : 'comes'} in ${named(at)}, ${goes} ${isWaiting ? 'till something changes' : `for ${left.toFixed(1)} s ${DOES[next.do]}`}`;
}

function second({
  pose,
  epochMs,
  lives,
  burnsOut,
  matchesLeft,
}: Moment): string[] {
  const at = (epochMs - startedAt) / 1000;
  const match =
    burnsOut > epochMs
      ? `burns ${((burnsOut - epochMs) / 1000).toFixed(0)} s`
      : 'dark';
  return [
    `${at.toFixed(0)} s: you in ${named(roomAt(roomKey(pose)))} at ${pose.u.toFixed(2)}, ${pose.v.toFixed(2)}, ${match}, ${matchesLeft} matches left`,
    ...lives.map((life) => doing(life, epochMs)),
  ];
}

const film = filmOf(round);
film.run(Infinity);
said(
  `Began in ${named(round.home)} at ${new Date(startedAt).toISOString()}: ${JSON.stringify(round.rules)}`,
);
for (const [tick, moment] of film.moments.entries()) {
  const at = ((tick - round.waited) * TICK_MS) / 1000;
  if (Number.isInteger(at) && at >= Number(from) && at <= Number(to))
    said(second(moment).join('\n'));
}
const last = film.moments.at(-1);
said(
  last?.diedAt === null
    ? 'The player was alive at the end'
    : `Caught after ${(((last?.diedAt ?? 0) - startedAt) / 1000).toFixed(1)} s`,
);
if (!film.isTrue())
  said('NOT the round that was played: somebody ended in another room');
