import { fillSlots } from '@/kernel/shared/i18n';

import type COPY from '../config/messages/en.json';
import type { MatchesPrompt } from '../lib/matches-prompt';
import classes from './cube.module.scss';
import { Cubles, type WithCubles } from './cubles-mark';

/** The lines about matches, and why the world refuses. */
export type MatchesCopy = (typeof COPY)['matches'];

type WithMatchesCopy = WithCubles & { copy: MatchesCopy };

type MatchesLineProps = WithMatchesCopy & {
  line: NonNullable<MatchesPrompt['line']>;
};

/** What `line` says, its price in cubles. */
export function MatchesLine({ line, copy, cubles }: MatchesLineProps) {
  if (line.says === 'refused') return copy.refused[line.why];
  return 'price' in line
    ? fillSlots(copy[line.says], {
        price: <Cubles sum={line.price} label={cubles} />,
      })
    : copy[line.says];
}

type FineTagProps = WithMatchesCopy & { fine: number };

/** The price tag of the mannequin by the player. */
export function FineTag({ fine, copy, cubles }: FineTagProps) {
  return (
    <p className={classes['tag']} aria-live="polite">
      {fillSlots(copy.fine, {
        fine: <Cubles sum={fine} label={cubles} />,
      })}
    </p>
  );
}
