import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';

import { Cubles, CublesMark, type WithCubles } from '@/cube/entities/cuble';

import type { COPY } from '../../../copy';
import type { Line, PuttingAway, Tagged } from '../../../matches';
import { AndTax, type WithAndTax } from '../../../sale';
import { keyed } from './keyed';
import classes from './matches-line.module.scss';

/** The lines about matches, and why the world refuses. */
export type MatchesCopy = (typeof COPY)['matches'] & {
  refused: (typeof COPY)['denials'];
  /** What being done with a match goes by, null where that is the matchbox's key. */
  away: Record<PuttingAway, string> | null;
};

type WithMatchesCopy = { copy: MatchesCopy };

/** What a line is worded by. */
type LineProps = WithCubles & WithMatchesCopy;

/** What a tag is worded by. */
export type TagProps = WithAndTax & WithMatchesCopy;

/** What `line` says, `away` making a button of what being done with the matchbox goes by. */
export function matchesLine(
  line: Line,
  { copy, cubles }: LineProps,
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

/** Of what comes up over the walk and goes by itself. */
export type WithOnShown = {
  /** Hears that it has been up its while. */
  onShown: () => void;
};

/** One that is given `onShown` goes by itself. */
type PriceTagProps = TagProps & Tagged & Partial<WithOnShown>;

/**
 * `tag` on paper: what it is for, its price, and the tax that goes with it.
 * Fire's is charred, a sin being part of what it costs. A tax just paid says
 * so, or it would read as one more price.
 */
export function PriceTag({ tag, copy, onShown, ...worded }: PriceTagProps) {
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
      {'tax' in tag
        ? copy.tags[tag.on]
        : fillSlots(copy.paid, { tax: copy.tags[tag.on] })}
      {tag.price > 0 && (
        <>
          {' '}
          <Cubles sum={tag.price} label={worded.cubles} />
        </>
      )}
      {'tax' in tag && <AndTax {...pick(tag, 'tax')} {...worded} />}
      {isSin && <span className={classes['sin']}> {copy.sin}</span>}
    </p>
  );
}
