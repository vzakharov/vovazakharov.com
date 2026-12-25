import { useEffect } from 'react';

import { world } from './use-world';

const EVERY = 100;

/** Keeps the page's world in reach while `isTended`, where nothing tends it every frame. */
export function useWorldTended(isTended: boolean): void {
  useEffect(() => {
    if (!isTended) return;
    const leave = world.attend();
    const timer = setInterval(world.tend, EVERY);
    return () => {
      clearInterval(timer);
      leave();
    };
  }, [isTended]);
}
