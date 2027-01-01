import type { Ranged } from '@/kernel/shared/typings';

import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Worn } from '../../heads';
import {
  COUNTED,
  LAST_COUNTED,
  lineOn,
  ONE_SHORT,
  OPENS_AS,
  type Saying,
} from '../../speech';
import { COUNTS, type Deed, MIRRORS, OFFERS, WEARS } from './doings';
import type { Errand } from './errands';

/** What it says as it puts itself on a thing. */
function wearing(night: number, nth: number, worn: Worn): Saying[] {
  const { asks, granted, opens, holds, slips } = WEARS;
  return [
    { at: asks, text: lineOn('asks', night, nth), as: null },
    { at: granted, text: lineOn('granted', night, nth), as: null },
    { at: opens, text: OPENS_AS[worn], as: worn },
    ...holds.map((at, more) => ({
      at,
      text: lineOn('holds', night, nth * holds.length + more),
      as: worn,
    })),
    { at: slips, text: lineOn('slips', night, nth), as: worn },
  ];
}

const offering = (night: number, nth: number): Saying[] =>
  [
    ...OFFERS.invites.map((at, more) => ({
      at,
      text: lineOn('invites', night, nth + more),
    })),
    { at: OFFERS.pleads, text: lineOn('offers', night, nth) },
    { at: OFFERS.gives_up, text: lineOn('gives_up', night, nth) },
  ].map((saying) => ({ ...saying, as: null }));

const counting = (night: number, nth: number): Saying[] =>
  [
    ...COUNTED.map((text, more) => ({
      at: COUNTS.from + more * COUNTS.apart,
      text,
    })),
    { at: COUNTS.wonders, text: ONE_SHORT },
    { at: COUNTS.last, text: LAST_COUNTED },
    { at: COUNTS.adds_up, text: lineOn('adds_up', night, nth) },
  ].map((saying) => ({ ...saying, as: null }));

/** To the mirror, whoever that shows having been asked before on that night or not. */
const mirroring = (night: number, isFirst: boolean): Saying[] =>
  (isFirst
    ? ([
        [MIRRORS.greets, 'greets'],
        [MIRRORS.asks, 'asks_after'],
        [MIRRORS.sees, 'sees'],
        [MIRRORS.promises, 'promises'],
      ] as const)
    : ([
        [MIRRORS.greets, 'greets'],
        [MIRRORS.sees, 'reports'],
      ] as const)
  ).map(([at, on]) => ({
    at,
    text: lineOn(on, night, isFirst ? 0 : 1),
    as: null,
  }));

/** What it says doing `deed` the way `errand` has it, by the seconds into that. */
function saidAt(errand: Errand, { inNight }: Deed, night: number): Saying[] {
  if (errand.does === 'wear') return wearing(night, inNight, errand.head.as);
  const { does } = errand;
  if (does === 'offer') return offering(night, inNight);
  if (does === 'count') return counting(night, inNight);
  return mirroring(night, inNight === 0);
}

/** The same by the seconds since dusk. */
export const saidDoing = (
  errand: Errand,
  deed: Deed,
  night: number,
): Saying[] =>
  saidAt(errand, deed, night).map((saying) => ({
    ...saying,
    at: deed.from + saying.at,
  }));

/** How many of its ways it mutters on, and how long a way has to be for that. */
const MUTTERS_ON = 0.6;
const LONG_ENOUGH = 12;

const muttered = rollWith(
  roll.over(
    roll.key({ night: roll.int, stay: roll.int, inTurn: roll.int }),
    roll.struct({
      does: roll.uniform(0, 1),
      when: roll.uniform(0.3, 0.55),
      which: roll.pick(6),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/nobody-in-it/mutters/${path}`),
);

/** What it says to itself on one of its ways, the `inTurn`th of its `stay`th room. */
export function mutteredOn(
  { from, to }: Ranged,
  night: number,
  stay: number,
  inTurn: number,
): Saying[] {
  const { does, when, which } = muttered.at({ night, stay, inTurn });
  if (does > MUTTERS_ON || to - from < LONG_ENOUGH) return [];
  const text = lineOn('mutters', night, which);
  return [{ at: lerp(from, to, when), text, as: null }];
}
