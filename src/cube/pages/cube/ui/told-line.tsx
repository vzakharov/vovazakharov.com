import { useState } from 'react';

import { giftSaid, useTold, world } from '@/cube/widgets/session';

import type COPY from '../config/messages/en.json';
import classes from './told-line.module.scss';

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
