import { fillSlots } from '@/kernel/shared/i18n';

import { formatCubles } from '../lib/figures';
import type { WithGift } from '../lib/told';
import classes from './cube.module.scss';

type GiftLineProps = WithGift & {
  /** The line, `{count}` its cubles. */
  copy: string;
  /** Hears that the line has been up its while. */
  onSaid: () => void;
};

/** A line that comes up with the day's cubles, and goes by itself. */
export const GiftLine = ({ gift, copy, onSaid }: GiftLineProps) =>
  gift !== null && (
    <output className={classes['gift']} onAnimationEnd={onSaid}>
      {fillSlots(copy, { count: formatCubles(gift) })}
    </output>
  );
