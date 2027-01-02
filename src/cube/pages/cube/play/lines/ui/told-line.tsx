import { useState } from 'react';

import { giftSaid, useTold, world } from '@/cube/widgets/session';

import type { COPY } from '../../../copy';
import type { WithHome } from '../../../start';
import classes from './told-line.module.scss';

type ToldLineProps = WithHome & { copy: (typeof COPY)['told'] };

/** A line that comes up and goes by itself: the day's cubles first, then that the player is in their own room. */
export function ToldLine({ isHome, copy }: ToldLineProps) {
  const { gift } = useTold();
  const [isHomeTold, setIsHomeTold] = useState(false);
  if (gift !== null) {
    return (
      <output
        key="gift"
        className={classes['told']}
        onAnimationEnd={world.thanked}
      >
        {giftSaid(gift)}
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
