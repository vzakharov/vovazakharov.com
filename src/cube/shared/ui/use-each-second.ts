import { useSyncExternalStore } from 'react';

import { SECOND_MS } from '../lib/clock';

function everySecond(onChange: () => void): () => void {
  const timer = setInterval(onChange, SECOND_MS);
  return () => {
    clearInterval(timer);
  };
}

/**
 * What `look` sees, looked at again each second; `before` in the static HTML,
 * which knows no time. It renders anew only for another value, so `look` gives
 * the same object for as long as it sees the same.
 */
export const useEachSecond = <Seen>(look: () => Seen, before: Seen): Seen =>
  useSyncExternalStore(everySecond, look, () => before);
