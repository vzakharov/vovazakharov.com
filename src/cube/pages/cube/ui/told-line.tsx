<<<<<<< HEAD
import { useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';

import type COPY from '../config/messages/en.json';
import { formatCubles } from '../lib/figures';
=======
import type { WithGift } from '@/cube/features/link';
import { giftSaid } from '@/cube/widgets/session';

import type COPY from '../config/messages/en.json';
>>>>>>> origin/main
import classes from './cube.module.scss';
import { useTold, world } from './use-world';

export type WithHome = {
  /** Whether the walk began in the player's own room, brought there by a death. */
  isHome: boolean;
};

type ToldLineProps = WithHome & { copy: (typeof COPY)['told'] };

/** A line that comes up and goes by itself: the day's cubles first, then where a death has left the player. */
export function ToldLine({ isHome, copy }: ToldLineProps) {
  const { gift } = useTold();
  const [isHomeTold, setIsHomeTold] = useState(false);
  if (gift !== null) {
    return (
<<<<<<< HEAD
      <output
        key="gift"
        className={classes['told']}
        onAnimationEnd={world.thanked}
      >
        {fillSlots(gift.isFirst ? copy.firstGift : copy.gift, {
          count: formatCubles(gift.cubles),
        })}
=======
      <output key="gift" className={classes['told']} onAnimationEnd={onThanked}>
        {giftSaid(gift)}
>>>>>>> origin/main
      </output>
    );
  }
  return (
    isHome &&
    !isHomeTold && (
      <output
        key="home"
        className={classes['told']}
        onAnimationEnd={() => {
          setIsHomeTold(true);
        }}
      >
        {copy.home}
      </output>
    )
  );
}
