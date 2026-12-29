import type { Drawing } from '@/cube/shared/backend-protocol';
import type { OffPaper } from '@/cube/features/happenings';

import { firstOf, type Twitch, UNSTIRRED } from './twitch';

/** In how many steps a drawing's lines go off its sheet, and come back. */
const GOES_IN = 16;

/** The id of the sheet of id `sheet` while its creature is out of it. */
export const leftId = (sheet: string): string => `${sheet}/left`;

/** What the sheet a creature climbs out of shows, the paper blank under it: a frame numbered by how many of `GOES_IN` are still drawn. */
export function leavingAt({ offPaper: out }: OffPaper): Twitch {
  const still = Math.ceil((1 - out) * GOES_IN);
  if (still === 0) return UNSTIRRED;
  const frames = [still, still - 1, still + 1].filter(
    (frame) => frame > 0 && frame <= GOES_IN,
  );
  return { frames, shown: still };
}

/** What of `drawing` is on the sheet in that `frame`: its first lines, its last being the first to go. */
export const stillOn = (drawing: Drawing, frame: number): Drawing =>
  firstOf(drawing, frame / GOES_IN);
