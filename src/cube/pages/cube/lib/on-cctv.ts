let isOn: boolean | null = null;

/**
 * Whether a camera hangs over every suite bought, and its owner's list shows
 * the suite as that camera sees it. On trial: with `?no_cctv` in the URL a page
 * opens with, no camera hangs, and the list shows the view out of each.
 */
export const isOnCctv = (): boolean =>
  (isOn ??= !new URLSearchParams(globalThis.location.search).has('no_cctv'));
