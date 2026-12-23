/** How much of a public ID a player reads: enough to tell two apart. */
const SHOWN = 8;

/** `id` as the account window and a sold room's board show it. */
export const shownId = (id: string): string => id.slice(0, SHOWN);
