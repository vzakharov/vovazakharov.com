import {
  type Fault,
  type Genome,
  NOVICES,
  TICKS,
  type Verdict,
} from '@/arcade/entities/game';

import type { Trouble } from './cabinet';
import { GLOSSES } from './glosses';

const and = (parts: readonly string[]): string => parts.join(' and ');

/** What `genome` says, in words anybody uses. */
export function plainly(genome: Genome): string {
  const { aim, chain, perils, twists, control, plan } = genome;
  const whole = [
    `The aim is to ${GLOSSES.aim[aim]}`,
    ...(chain.length === 0
      ? []
      : [`by ${chain.map((gene) => GLOSSES.by[gene]).join(', by ')}`]),
    ...(perils.length === 0
      ? []
      : [`against ${and(perils.map((gene) => GLOSSES.against[gene]))}`]),
  ].join(', ');
  const odd =
    twists.length === 0
      ? ''
      : `, with ${and(twists.map((gene) => GLOSSES.with[gene]))}`;
  return `${whole}. You are ${GLOSSES.as[control]}; the place is ${GLOSSES.in[plan]}${odd}.`;
}

export function troubleOf(trouble: Trouble): string {
  if ('unknown' in trouble) {
    return `Not in the language: ${trouble.unknown.join(', ')}.`;
  }
  const { gene, fits } = trouble;
  const others = fits.length === 0 ? '' : ` What could: ${fits.join(', ')}.`;
  return gene === ''
    ? `The sentence cannot be finished from there.${others}`
    : `“${gene}” cannot stand there.${others}`;
}

const FAULTY: Record<Fault, string> = {
  idle: 'It plays itself: nobody was at the stick, and the round was won.',
  stuck: 'Holding one thing down wins it, so there is nothing to play.',
  luck: 'Shaking the stick wins it.',
  hopeless: 'Not even the expert got through the first round.',
  short: 'It is over before anybody knows what it was.',
};

export function summed(verdict: Verdict | null): string {
  if (verdict === null) return 'The critic is playing it now.';
  const { fault, novices } = verdict;
  if (fault !== null) return `${FAULTY[fault]} No machine would hold this one.`;
  if (novices === 0) return 'A game, and a hard one.';
  return novices === NOVICES ? 'A game, and a gentle one.' : 'A game.';
}

/** How each of the four who tried it did. */
export function players(
  verdict: Verdict | null,
): ReadonlyArray<readonly [string, string]> {
  const { fault, best, novices } = verdict ?? {
    fault: null,
    best: null,
    novices: 0,
  };
  if (best === null) {
    return [
      ['Idler', '…'],
      ['Masher', '…'],
      ['Beginner', '…'],
      ['Expert', '…'],
    ];
  }
  const seconds = Math.round(best.ticks / TICKS);
  const isDull = fault === 'idle' || fault === 'stuck' || fault === 'luck';
  return [
    ['Idler', fault === 'idle' ? 'wins' : 'loses'],
    [
      'Masher',
      fault === 'stuck' || fault === 'luck'
        ? 'wins'
        : fault === 'idle'
          ? 'not asked'
          : 'loses',
    ],
    [
      'Beginner',
      fault === null
        ? `wins ${String(novices)} of ${String(NOVICES)}`
        : 'not asked',
    ],
    [
      'Expert',
      isDull
        ? 'not asked'
        : best.isWon
          ? `wins in ${String(seconds)} s`
          : `fails at ${String(seconds)} s`,
    ],
  ];
}
