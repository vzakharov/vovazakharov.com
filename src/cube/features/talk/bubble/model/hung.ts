import { plus, times, UP, type Vec3 } from '@/cube/entities/world';

import { BUBBLE_OUTLINE, bubbleAt, LOUDSPEAKER } from '../../drawing';
import { BUBBLE, momentOf, type Talk } from '../../line';
import { cardOf, type Drawn, inkedOn, scrapOf } from './card';
import { loudspeakerIn } from './loudspeaker';
import { sheetBy } from './sheet';
import { asideOf, type Talker } from './talker';

/**
 * What `talker` is heard to say of `talk` at `now`, in seconds of the page's
 * own clock: the card beside their head, what is written on it, and its
 * loudspeaker, drawn as on where `isHeard` by whoever looks. Seen `isAfar`, all
 * of it is made of less.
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
    for (const scrap of scraps) add(scrapOf(sheet, scrap, BUBBLE_OUTLINE));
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
 * The middle of the bubble `talker` has up at `now`, in their room, how far
 * from it the far edge of its loudspeaker is, and the place over its middle that
 * clears both; null once the loudspeaker is gone too.
 */
export function bubbleOf(
  talk: Talk,
  now: number,
  talker: Talker,
): { at: Vec3; above: Vec3; reach: number } | null {
  const aside = asideOf(talker);
  const isUp = talk.some(
    (press) =>
      (bubbleAt(press, momentOf(press, now), aside)?.loudspeaker ?? null) !==
      null,
  );
  if (!isUp) return null;
  const { pinnedAt, headWide } = sheetBy(talker, aside);
  const clear = (half: number): number => (half + LOUDSPEAKER) * headWide;
  return {
    at: pinnedAt,
    above: plus(pinnedAt, times(UP, clear(BUBBLE.tall / 2))),
    reach: clear(BUBBLE.wide / 2),
  };
}
