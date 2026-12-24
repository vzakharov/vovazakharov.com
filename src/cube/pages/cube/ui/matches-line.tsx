import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';

import type COPY from '../config/messages/en.json';
import type { Line, PuttingAway, Tag, Tagged } from '../lib/matches-prompt';
import classes from './cube.module.scss';
import { Cubles, type WithCubles } from './cubles-mark';

/** The lines about matches, why the world refuses, and what being done with a match goes by. */
export type MatchesCopy = (typeof COPY)['matches'] & {
  refused: (typeof COPY)['denials'];
  /** What being done with it goes by, null where that is the matchbox's key. */
  away: Record<PuttingAway, string> | null;
};

/** What `line` says, `away` making a button of what being done with the matchbox goes by. */
export function matchesLine(
  line: Line,
  copy: MatchesCopy,
  away: (name: string) => ReactNode,
): ReactNode {
  if (line.says === 'refused') return copy.refused[line.why];
  if (line.says !== 'strike' && line.says !== 'burn') return copy[line.says];
  const name = copy.away?.[line.says] ?? line.key;
  if (name === null) return line.says === 'strike' ? copy.strikeOnly : null;
  return fillSlots(copy[line.says], { away: away(name) });
}

/** What `tag` is for. */
function tagged(tag: Tag, { tags }: MatchesCopy): ReactNode {
  if (tag.on !== 'matches') return tags[tag.on];
  const { count } = tag;
  return count === 1 ? tags.match : fillSlots(tags.matches, { count });
}

/** What a price tag takes of whatever shows it. */
export type Tagging = WithCubles & {
  /** Hears that a tax's tag has been up its while. */
  onTaxShown: () => void;
};

type PriceTagProps = Tagging & Tagged & { copy: MatchesCopy };

/**
 * `tag` on paper: what it is for, and its price. Fire's is charred, a sin being
 * part of what it costs, and a tax's goes by itself.
 */
export function PriceTag({ tag, copy, cubles, onTaxShown }: PriceTagProps) {
  const isSin = tag.on === 'arson';
  return (
    <p
      className={cx(
        classes['tag'],
        isSin && classes['charred'],
        tag.on === 'tax' && classes['taxed'],
      )}
      onAnimationEnd={onTaxShown}
      aria-live="polite"
    >
      {tagged(tag, copy)}
      {tag.on !== 'welcome' && (
        <>
          {' '}
          <Cubles sum={tag.price} label={cubles} />
        </>
      )}
      {isSin && <span className={classes['sin']}> {copy.sin}</span>}
    </p>
  );
}
