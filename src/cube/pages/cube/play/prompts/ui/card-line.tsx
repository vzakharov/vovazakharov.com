import { cx } from '@/kernel/shared/lib/class-names';
import type { Clickable, WithChildren } from '@/kernel/shared/typings';

import classes from './card-line.module.scss';
import type { WithOnShown } from './matches-line';

/** What a line on a card does once it is pressed, and once it has been read. */
export type Pressable = Clickable & WithOnShown;

type CardLineProps = WithChildren &
  WithOnShown & {
    /** What its card is of. */
    stock: 'cubon' | 'paper';
    /** Whether it is up for long enough to think about, and not only to read. */
    isStaying: boolean;
  };

/**
 * A line over the walk, on a card of its own, which goes by itself. One that
 * leads somewhere has a button or a link for its one child, and is that as a
 * whole. Another line after it takes another `key`, to be up for as long.
 */
export const CardLine = ({
  stock,
  isStaying,
  onShown,
  children,
}: CardLineProps) => (
  <output
    className={cx(
      classes['line'],
      classes[stock],
      classes[isStaying ? 'staying' : 'passing'],
    )}
    onAnimationEnd={onShown}
  >
    {children}
  </output>
);
