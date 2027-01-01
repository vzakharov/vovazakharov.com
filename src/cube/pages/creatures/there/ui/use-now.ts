import { useSyncExternalStore } from 'react';

const SECOND_MS = 1000;

function everySecond(onChange: () => void): () => void {
  const timer = setInterval(onChange, SECOND_MS);
  return () => {
    clearInterval(timer);
  };
}

const thisSecond = (): number => Math.floor(Date.now() / SECOND_MS) * SECOND_MS;

/** The second it is, in milliseconds since the epoch; null in the static HTML, which knows no time. */
export const useNow = (): number | null =>
  useSyncExternalStore(everySecond, thisSecond, () => null);
