import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';

import type COPY from '../config/messages/en.json';
import type { Line, PuttingAway, Tag } from '../lib/matches-prompt';
import classes from './cube.module.scss';
import { Cubles, type WithCubles } from './cubles-mark';

/** The lines about matches, why the world refuses, and what being done with a match goes by. */
export type MatchesCopy = (typeof COPY)['matches'] & {
  refused: (typeof COPY)['denials'];
  away: Record<PuttingAway, string>;
};

/** What `line` says, `away` making a button of what being done with the match goes by. */
export function matchesLine(
  line: Line,
  copy: MatchesCopy,
  away: (name: string) => ReactNode,
): ReactNode {
  if (line.says === 'refused') return copy.refused[line.why];
  const said = copy[line.says];
  return line.says === 'strike' || line.says === 'burn'
    ? fillSlots(said, { away: away(copy.away[line.says]) })
    : said;
}

type PriceTagProps = WithCubles & { tag: Tag; copy: MatchesCopy };

/**
 * `tag` on paper: what it is for, and its price. Fire's is charred, a sin being
 * part of what it costs.
 */
export function PriceTag({ tag, copy, cubles }: PriceTagProps) {
  const isSin = tag.on === 'arson';
  return (
    <p
      className={cx(classes['tag'], isSin && classes['charred'])}
      aria-live="polite"
    >
      {copy.tags[tag.on]} <Cubles sum={tag.price} label={cubles} />
      {isSin && <span className={classes['sin']}> {copy.sin}</span>}
    </p>
  );
}
