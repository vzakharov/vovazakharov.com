import { useEffect, useState } from 'react';

/**
 * What `ask` last told, asked again `everyMs` after each answer, and handed
 * the one before to stand by; null until it first answers. Wherever it throws,
 * so does the component.
 */
export function usePolled<T>(
  ask: (last: T | null) => T | Promise<T>,
  everyMs: number,
): T | null {
  const [told, setTold] = useState<T | null>(null);
  const [broken, setBroken] = useState<Error | null>(null);
  useEffect(() => {
    let isLeft = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const turn = (last: T | null): void => {
      Promise.resolve(last)
        .then(ask)
        .then((answer) => {
          if (isLeft) return;
          setTold(() => answer);
          timer = setTimeout(turn, everyMs, answer);
        })
        .catch(setBroken);
    };
    turn(null);
    return () => {
      isLeft = true;
      clearTimeout(timer);
    };
  }, [ask, everyMs]);
  if (broken !== null) throw broken;
  return told;
}
