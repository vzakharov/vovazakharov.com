import type { ReactNode } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import { Cubles, CublesMark, type WithCubles } from '@/cube/entities/cubles';

import type COPY from '../config/messages/en.json';
import type { Line, PuttingAway, Tagged } from '../lib/matches-prompt';
import { keyed } from './keyed';
import classes from './tag.module.scss';

/** The lines about matches, and why the world refuses. */
export type MatchesCopy = (typeof COPY)['matches'] & {
  refused: (typeof COPY)['denials'];
  /** What being done with a match goes by, null where that is the matchbox's key. */
  away: Record<PuttingAway, string> | null;
};

/** What a tag and a line are worded by. */
export type TagProps = WithCubles & { copy: MatchesCopy };

/** What `line` says, `away` making a button of what being done with the matchbox goes by. */
export function matchesLine(
  line: Line,
  { copy, cubles }: TagProps,
  away: (name: string) => ReactNode,
): ReactNode {
  if (
    line.says === 'short' ||
    (line.says === 'refused' && line.why === 'short')
  )
    return keyed(copy.short, { cubles: <CublesMark label={cubles} /> });
  if (line.says === 'refused') return copy.refused[line.why];
  if (line.says !== 'strike' && line.says !== 'burn')
    return keyed(copy[line.says]);
  const name = copy.away?.[line.says] ?? line.key;
  if (name === null)
    return line.says === 'strike' ? keyed(copy.strikeOnly) : null;
  return keyed(copy[line.says], { away: away(name) });
}

type PriceTagProps = TagProps &
  Tagged & {
    /** Hears that the tag has been up its while: one with this goes by itself. */
    onShown?: () => void;
  };

/**
 * `tag` on paper: what it is for, and its price. Fire's is charred, a sin being
 * part of what it costs.
 */
export function PriceTag({ tag, copy, cubles, onShown }: PriceTagProps) {
  const isSin = tag.on === 'arson';
  return (
    <p
      className={cx(
        classes['tag'],
        isSin && classes['charred'],
        onShown !== undefined && classes['passing'],
      )}
      onAnimationEnd={onShown}
      aria-live="polite"
    >
      {copy.tags[tag.on]}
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
