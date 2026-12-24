import { fillSlots } from '@/kernel/shared/i18n';

import type COPY from '../config/messages/en.json';
import { formatCubles } from '../lib/figures';
import type { WithGift } from '../lib/told';
import classes from './cube.module.scss';

type ToldLineProps = WithGift & {
  /** Whether the walk began in the player's own room, brought there by a death. */
  isHome: boolean;
  copy: (typeof COPY)['told'];
  /** Hears that the line of the gift has been up its while. */
  onThanked: () => void;
};

/** A line that comes up and goes by itself: the day's cubles first, then where a death has left the player. */
export const ToldLine = ({ gift, isHome, copy, onThanked }: ToldLineProps) => {
  if (gift !== null) {
    return (
      <output key="gift" className={classes['told']} onAnimationEnd={onThanked}>
        {fillSlots(gift.isFirst ? copy.firstGift : copy.gift, {
          count: formatCubles(gift.cubles),
        })}
      </output>
    );
  }
  return (
    isHome && (
      <output key="home" className={classes['told']}>
        {copy.home}
      </output>
    )
  );
};
