/**
 * Page source that holds still what fades by itself. That goes by the page's
 * own clock, which nothing slows, so a slow machine takes its picture long
 * after it has gone.
 */

/** Stops whatever fades, or what has `named` in its animation's name alone, as it is `ms` after it began. */
export const fadesHeldAt = (ms: number, named = ''): string =>
  `for (const told of document.getAnimations()) {
    if (!(told.animationName ?? '').includes(${JSON.stringify(named)})) continue;
    told.pause();
    told.currentTime = ${String(ms)};
  }`;

/** Lets whatever `fadesHeldAt` stopped go on. */
export const FADES_LET_GO =
  'for (const told of document.getAnimations()) told.play();';
