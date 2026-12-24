import { useEffect, useState } from 'react';

import { isScripted } from '../lib/start';
import { useHeld } from './use-account';
import { useTold, world } from './use-world';

/** How long the world is given to say whether a death waits, in milliseconds. */
const WITHIN = 4000;
const TEND_EVERY = 100;

/**
 * Whether the page is still asking the world if the player died while away:
 * nothing else is shown before that death. Only a browser that remembers a
 * player asks, and `WITHIN` of its opening at most. `onDeath` hears of a
 * death, then or later. The world stays in reach until a walk is there to keep
 * it so, `isWalking`: the menu before one shows what the player owns.
 */
export function useDeathFirst(
  onDeath: () => void,
  isWalking: boolean,
): boolean {
  const { identity } = useHeld();
  const { player } = useTold();
  const [late, setLate] = useState(false);
  const isKnown = identity !== null && !isScripted();
  // Till the welcome, just before which a death is told: hanging up between them would lose it.
  const asking = isKnown && player === null && !late;
  const attends = isKnown && (asking || !isWalking);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLate(true);
    }, WITHIN);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  useEffect(
    () =>
      world.onChange(() => {
        if (world.death() !== null) onDeath();
      }),
    [onDeath],
  );

  useEffect(() => {
    if (!attends) return;
    const leave = world.attend();
    const timer = setInterval(world.tend, TEND_EVERY);
    return () => {
      clearInterval(timer);
      leave();
    };
  }, [attends]);

  return asking;
}
