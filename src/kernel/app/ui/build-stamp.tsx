'use client';

import { useEffect } from 'react';

/**
 * Gives the browser's console `build()`, which returns the commit the page was
 * built from, so a tab open since an older deploy can be told apart.
 */
export function BuildStamp() {
  useEffect(() => {
    const commit = process.env.NEXT_PUBLIC_COMMIT ?? 'dev';
    Object.defineProperty(globalThis, 'build', {
      value: () => commit,
      configurable: true,
    });
  }, []);
  return null;
}
