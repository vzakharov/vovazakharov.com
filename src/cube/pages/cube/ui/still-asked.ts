/** Whether the player asks of pages that nothing on them moves by itself. */
export const isStillAsked = (): boolean =>
  globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
