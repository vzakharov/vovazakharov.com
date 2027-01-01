import { pick } from '@/kernel/shared/lib/collections';

import {
  type Being,
  dip,
  flood,
  flop,
  type Gone,
  sip,
  spill,
  trudging,
} from '../../acts';
import { type Round, stretchAt } from '../../night';

const DRY_ACTS = { dip, flop, sip, spill };

/** It as it is at second `now` of a round, out of its paper and not on its way back into that. */
export function aboutIn(round: Round, gone: Gone, now: number): Being {
  const stretch = stretchAt(round, now);
  const being = trudging(gone, now);
  if (stretch.does === 'walk') return being;
  const { does, from, to, spot } = stretch;
  const into = now - from;
  return does === 'flood'
    ? flood(being, spot.at, into, {
        seconds: to - from,
        ...pick(stretch, 'swim'),
      })
    : DRY_ACTS[does](being, spot.at, into);
}
