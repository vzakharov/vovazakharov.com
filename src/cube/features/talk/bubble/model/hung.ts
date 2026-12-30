import { bubbleAt, OUTLINE } from '../../drawing';
import { momentOf, type Talk } from '../../line';
import { cardOf, type Drawn, inkedOn, scrapOf } from './card';
import { sheetBy } from './sheet';
import { asideOf, type Talker } from './talker';

/**
 * What `talker` is heard to say of `talk` at `now`, in seconds of the page's
 * own clock: the card beside their head and what is written on it, or, from
 * `isAfar`, a card nobody could tell the make of.
 */
export function talkDrawn(
  talk: Talk,
  now: number,
  talker: Talker,
  isAfar = false,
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
    const { board, rim, ink, scraps } = bubble;
    if (board !== null) add(cardOf(sheet, board, isAfar));
    for (const scrap of scraps) add(scrapOf(sheet, scrap, OUTLINE));
    if (rim !== null) drawn.ink.push(inkedOn(sheet, rim, { isOneSided: true }));
    drawn.ink.push(...ink.map((stroke) => inkedOn(sheet, stroke)));
  }
  return drawn;
}
