import { useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';

import type COPY from '../config/messages/en.json';
import { formatCubles } from '../lib/figures';
import { type Run, runAt, type Spent } from '../lib/spent';
import { stillAsked } from '../lib/still-asked';
import classes from './cube.module.scss';
import { Cubles, type WithCubles } from './cubles-mark';
import { useTold, world } from './use-world';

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

type FallingProps = WithCubles & { spent: Spent };

/** The balance running down, and what was paid falling off it. */
function Falling({ spent, cubles: label }: FallingProps) {
  const { paid } = spent;
  const balance = useRunning(spent);
  return (
    <span className={classes['spentUp']} aria-hidden>
      {/* Another payment starts this anew, and the balance runs on. */}
      <span
        key={paid}
        className={classes['spentHeld']}
        onAnimationEnd={({ target, currentTarget }) => {
          // What falls ends its own animation in here first.
          if (target === currentTarget) world.counted();
        }}
      >
        <span className={classes['spentHas']}>
          <Cubles sum={balance} {...{ label }} />
        </span>
        <span className={classes['spentPaid']}>
          −<Cubles sum={paid} {...{ label }} />
        </span>
      </span>
    </span>
  );
}

type SpentLineProps = WithCubles & { copy: (typeof COPY)['told'] };

/**
 * What the player has just paid and what that leaves them, up under the price
 * tag's place for as long as it takes to read, and gone by itself.
 */
export function SpentLine({ copy, cubles }: SpentLineProps) {
  const { spent } = useTold();
  return (
    <output className={classes['spent']}>
      {spent !== null && (
        <>
          <Falling {...{ spent, cubles }} />
          <span className={classes['unseen']}>
            {fillSlots(copy.spent, {
              spent: formatCubles(spent.paid),
              left: formatCubles(spent.has),
            })}
          </span>
        </>
      )}
    </output>
  );
}
