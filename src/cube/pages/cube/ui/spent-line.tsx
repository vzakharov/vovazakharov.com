import { useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';

import { Cubles, type WithCubles } from '@/cube/entities/cubles';
import { formatCubles } from '@/cube/entities/cubles/index.node-safe';
import { type Run, runAt, type Spent } from '@/cube/features/link';
import { useTold, world } from '@/cube/widgets/session';

import type COPY from '../config/messages/en.json';
import { stillAsked } from '../lib/still-asked';
import classes from './spent-line.module.scss';

/** `has`, run to from whatever number was up when it changed: `had` at first. */
function useRunning({ had, has }: Run): number {
  const [up, setUp] = useState(had);
  const upRef = useRef(had);
  useEffect(() => {
    const from = upRef.current;
    const { matches: isStill } = stillAsked();
    let began: number | null = null;
    let frame = 0;
    const tick = (time: number): void => {
      began ??= time;
      const next = isStill ? has : runAt({ had: from, has }, time - began);
      upRef.current = next;
      setUp(next);
      if (next !== has) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [has]);
  return up;
}

export type WithTold = {
  /** The lines that come up by themselves. */
  told: (typeof COPY)['told'];
};

type Placed = WithCubles & {
  /** Whether it goes in an element that shows the balance itself, under which what was paid falls. */
  isBeside?: boolean;
};

type FallingProps = Placed & { spent: Spent };

/** The balance running down, and what was paid falling off it. */
function Falling({ spent, isBeside, cubles: label }: FallingProps) {
  const { paid } = spent;
  const balance = useRunning(spent);
  return (
    <span className={classes['up']} aria-hidden>
      {/* Another payment starts this anew, and the balance runs on. */}
      <span
        key={paid}
        className={classes['held']}
        onAnimationEnd={({ target, currentTarget }) => {
          // What falls ends its own animation in here first.
          if (target === currentTarget) world.counted();
        }}
      >
        {isBeside !== true && (
          <span className={classes['has']}>
            <Cubles sum={balance} {...{ label }} />
          </span>
        )}
        <span className={classes['paid']}>
          −<Cubles sum={paid} {...{ label }} />
        </span>
      </span>
    </span>
  );
}

/**
 * What the player has just paid and what that leaves them, up under the price
 * tag's place for as long as it takes to read, and gone by itself.
 */
export function SpentLine({ told, cubles, isBeside }: Placed & WithTold) {
  const { spent } = useTold();
  return (
    <output className={classes[isBeside === true ? 'beside' : 'spent']}>
      {spent !== null && (
        <>
          <Falling {...{ spent, cubles, isBeside }} />
          <span className={classes['unseen']}>
            {fillSlots(told.spent, {
              spent: formatCubles(spent.paid),
              left: formatCubles(spent.has),
            })}
          </span>
        </>
      )}
    </output>
  );
}
