/** What a player asks of a page that moves by itself: whether to keep still, as it now is. */
export const stillAsked = (): MediaQueryList =>
  globalThis.matchMedia('(prefers-reduced-motion: reduce)');
