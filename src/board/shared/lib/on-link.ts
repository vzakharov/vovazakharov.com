/**
 * Whether `target` sits in a link an item's text renders: a press there follows
 * the link, and does nothing else to the board.
 */
export const onLink = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('a[href]') !== null;
