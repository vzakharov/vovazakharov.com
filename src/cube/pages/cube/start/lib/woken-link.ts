/**
 * The fragment of a link to whichever creature of theirs a player was last sent
 * a push about. `cube-push.js`, among the site's public files, opens the page
 * with it, and can read no module: the two change together.
 */
export const WOKEN = 'woken';

/** Whether the page was opened by a push. */
export const isWokenLink = (): boolean =>
  globalThis.location.hash === `#${WOKEN}`;

/** Opens the page anew as a push does: an older build of it may not have the creature. */
export function openWoken(): void {
  globalThis.history.replaceState(null, '', `#${WOKEN}`);
  globalThis.location.reload();
}
