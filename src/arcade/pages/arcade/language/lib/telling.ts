import type { Named } from '@/kernel/shared/typings';

import {
  type Fault,
  type Genome,
  NOVICES,
  TICKS,
  type Verdict,
} from '@/arcade/entities/game';
import type { Trouble } from '@/arcade/widgets/machine';

import { GLOSSES } from '../config/glosses';

const and = (parts: readonly string[]): string => parts.join(' and ');

/** What there is to do in a game of `genome`. */
export const aimOf = ({ aim }: Genome): string => GLOSSES.aim[aim];

/** What `genome` says, in words anybody uses. */
export function plainly(genome: Genome): string {
  const { chain, perils, twists, control, plan } = genome;
  const whole = [
    `The aim is to ${aimOf(genome)}`,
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

/** Why a sentence makes no game, for whoever wrote it. */
export function troubleOf(trouble: Trouble): string {
  if ('unknown' in trouble) {
    return `No machine knows the word ${trouble.unknown.join(', ')}.`;
  }
  const { gene, fits } = trouble;
  const others = fits.length === 0 ? '' : ` These can: ${fits.join(', ')}.`;
  return gene === ''
    ? `That makes no whole game.${others}`
    : `“${gene}” cannot stand there.${others}`;
}

const FAULTY: Record<Fault, string> = {
  idle: 'Nobody touched the stick, and it was won all the same.',
  stuck: 'Lean on the stick and it is won.',
  luck: 'Shake the stick and it is won.',
  hopeless:
    'The expert never got through the first round. That is the expert, though.',
  short: 'It is over before anybody knows what it was.',
};

/** What came of the four trying a game, in a sentence. */
export function summed({ fault, novices }: Verdict): string {
  if (fault !== null) return FAULTY[fault];
  if (novices === 0) return 'It can be won. It is hard.';
  return novices === NOVICES
    ? 'It can be won, by almost anybody.'
    : 'It can be won.';
}

/** What came of a game in several parts, each of which the four tried by itself. */
export const summedOfParts = (verdict: Verdict): string =>
  verdict.fault === null
    ? summed(verdict)
    : `One part of it went like this. ${summed(verdict)}`;

/** Who tried a game, and what became of them. */
export type Tester = Named & { fared: string };

const UNASKED = 'was not asked';

/** How each of the four who tried a game did, the least able first. */
export function testers({ fault, best, novices }: Verdict): Tester[] {
  const seconds = String(Math.round(best.ticks / TICKS));
  const isShaken = fault === 'stuck' || fault === 'luck';
  const expert = best.isWon
    ? `won in ${seconds} seconds`
    : `lasted ${seconds} seconds`;
  return [
    {
      name: 'The one who does nothing',
      fared: fault === 'idle' ? 'won' : 'lost',
    },
    {
      name: 'The one who shakes the stick',
      fared: isShaken ? 'won' : fault === 'idle' ? UNASKED : 'lost',
    },
    {
      name: 'The beginner',
      fared:
        fault === null
          ? `won ${String(novices)} times of ${String(NOVICES)}`
          : UNASKED,
    },
    {
      name: 'The expert',
      fared: isShaken || fault === 'idle' ? UNASKED : expert,
    },
  ];
}
