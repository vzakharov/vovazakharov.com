import {
  type LastPlace,
  lastPlaceSchema,
} from '@/cube/shared/backend-protocol';

import { type Forgetting, storedIn, type Storing } from './storing';

/** Where the place of public ID `player` is kept, or of nobody signed in. */
const keyOf = (player: string | null): string =>
  `cube.place/${player ?? 'nobody'}`;

/** How often a walk's place is written down, at most, in milliseconds. */
const EVERY_MS = 1000;

/** Has a walk's place be `place` at `nowMs`, on a clock that never goes back. */
type KeepPlace = (place: LastPlace, nowMs: number) => void;

export type LastPlaces = Forgetting & {
  /** Where the player was last in this browser; null for nowhere yet. */
  last: () => LastPlace | null;
  /** What keeps the place of a walk that begins now. */
  walked: () => KeepPlace;
};

/**
 * Where the player was last, kept in the browser's storage, which `storageOf`
 * answers with, filed under the public ID that `playerOf` does. The world
 * remembers a signed-in player better, so this is for when it does not answer,
 * and for whoever is not signed in. Somewhere walked signed out is that of
 * whoever signs in next, until they walk themselves.
 */
export function openLastPlaces(
  storageOf: () => Storing,
  playerOf: () => string | null,
): LastPlaces {
  const stored = storedIn(storageOf);

  const placeOf = (player: string | null): LastPlace | null =>
    stored((storage) => {
      const text = storage.getItem(keyOf(player));
      return text === null
        ? null
        : (lastPlaceSchema.safeParse(JSON.parse(text)).data ?? null);
    }, null);

  return {
    last: () => placeOf(playerOf()) ?? placeOf(null),
    walked: () => {
      let walker = playerOf();
      let kept = '';
      let keptAt = -Infinity;
      return (place, nowMs) => {
        if (nowMs - keptAt < EVERY_MS) return;
        const player = playerOf();
        // The walk of one who has signed out is theirs, not the next player's.
        if (walker !== null && player === null) return;
        const text = JSON.stringify(place);
        // Of two pages, the place is that of the one that moved last.
        if (walker === player && text === kept) return;
        walker = player;
        kept = text;
        keptAt = nowMs;
        stored((storage) => {
          storage.setItem(keyOf(player), text);
          if (player !== null) storage.removeItem(keyOf(null));
        }, undefined);
      };
    },
    forget: (player) => {
      stored((storage) => {
        storage.removeItem(keyOf(player));
      }, undefined);
    },
  };
}
