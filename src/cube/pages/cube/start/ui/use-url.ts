import { useSyncExternalStore } from 'react';

const onHashChange = (onChange: () => void): (() => void) => {
  globalThis.addEventListener('hashchange', onChange);
  return () => {
    globalThis.removeEventListener('hashchange', onChange);
  };
};

const unsaid = (): boolean => false;

/** Whether the URL says what `says` looks for, by its fragment as it changes; the static HTML's says nothing. */
export const useUrl = (says: () => boolean): boolean =>
  useSyncExternalStore(onHashChange, says, unsaid);
