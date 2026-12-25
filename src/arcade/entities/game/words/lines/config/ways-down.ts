import type { Pull } from '../../../design';
import type { Sign } from '../model/line';

/** Which way whatever is loose falls, in a sign and in words. */
export type WayDown = { sign: Sign; way: string };

/** Which way down is by each pull; null for one that nobody has to be told of. */
export const WAYS_DOWN: Record<Pull, WayDown | null> = {
  none: null,
  down: null,
  left: { sign: 'left', way: 'TO THE LEFT' },
  right: { sign: 'right', way: 'TO THE RIGHT' },
  centre: { sign: 'together', way: 'TO THE MIDDLE' },
  out: { sign: 'edge', way: 'TO THE EDGES' },
  player: { sign: 'after', way: 'TOWARDS YOU, WHEREVER YOU ARE' },
};

/** The same where it is another every so often. */
export const ANOTHER_WAY: WayDown = {
  sign: 'time',
  way: 'THIS WAY, THEN THAT',
};
