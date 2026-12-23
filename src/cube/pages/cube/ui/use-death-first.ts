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
 * death, then or later.
 */
export function useDeathFirst(onDeath: () => void): boolean {
  const { identity } = useHeld();
  const { player } = useTold();
  const [late, setLate] = useState(false);
  // A death is told just before the welcome, and hanging up between them would lose it.
  const asking = identity !== null && player === null && !late && !isScripted();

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
    if (!asking) return;
    const leave = world.attend();
    const timer = setInterval(world.tend, TEND_EVERY);
    return () => {
      clearInterval(timer);
      leave();
    };
  }, [asking]);

  return asking;
}
