import type { Vec3 } from '@/cube/entities/world';

import { bubbleAt, LOUDSPEAKER, OUTLINE } from '../../drawing';
import { BUBBLE, momentOf, type Talk } from '../../line';
import { cardOf, type Drawn, inkedOn, scrapOf } from './card';
import { loudspeakerIn } from './loudspeaker';
import { sheetBy } from './sheet';
import { asideOf, type Talker } from './talker';

/**
 * What `talker` is heard to say of `talk` at `now`, in seconds of the page's
 * own clock: the card beside their head, what is written on it, and its
 * loudspeaker, on where whoever sees it hears them. From `isAfar`, nobody could
 * tell the make of any of it.
 */
export function talkDrawn(
  talk: Talk,
  now: number,
  talker: Talker,
  { isAfar = false, isHeard = false } = {},
): Drawn {
  const drawn: Drawn = { quads: [], ink: [] };
  const add = ({ quads, ink }: Drawn): void => {
    drawn.quads.push(...quads);
    drawn.ink.push(...ink);
  };
  const aside = asideOf(talker);
  const sheet = sheetBy(talker, aside);
  for (const press of talk) {
    const bubble = bubbleAt(press, momentOf(press, now), aside);
    if (bubble === null) continue;
    const { board, rim, ink, scraps, loudspeaker } = bubble;
    if (board !== null) add(cardOf(sheet, board, isAfar));
    for (const scrap of scraps) add(scrapOf(sheet, scrap, OUTLINE));
    if (rim !== null) drawn.ink.push(inkedOn(sheet, rim, { isOneSided: true }));
    drawn.ink.push(...ink.map((stroke) => inkedOn(sheet, stroke)));
    if (loudspeaker !== null) {
      const isBoard = board !== null;
      add(
        loudspeakerIn(sheet, loudspeaker, { isOn: isHeard, isAfar, isBoard }),
      );
    }
  }
  return drawn;
}

/**
 * The middle of the bubble `talker` has up at `now`, in their room, and how far
 * from it the far edge of its loudspeaker is; null once that is gone too.
 */
export function bubbleOf(
  talk: Talk,
  now: number,
  talker: Talker,
): { at: Vec3; reach: number } | null {
  const aside = asideOf(talker);
  const isUp = talk.some(
    (press) =>
      (bubbleAt(press, momentOf(press, now), aside)?.loudspeaker ?? null) !==
      null,
  );
  if (!isUp) return null;
  const { pinnedAt, headWide } = sheetBy(talker, aside);
  return { at: pinnedAt, reach: (BUBBLE.wide / 2 + LOUDSPEAKER) * headWide };
}
