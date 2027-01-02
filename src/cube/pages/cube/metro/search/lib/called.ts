import { type Charted, STATION_WORDS } from '@/cube/entities/world';
import { plantedMaze } from '@/cube/features/player';

/** How many letters a station's own word has. */
const OWN_LETTERS = 6;

/** How many stations are told of where there would be more. */
const MOST_TOLD = 6;

/** How many crossroads are looked at for one that would do. */
const MOST_LOOKED = 1500;

/** How each of the two words of a station's name starts, in lower case. */
type Asked = { own: string; after: string };

const startsSo = (word: string, start: string): boolean =>
  word.toLowerCase().startsWith(start);

/** Every station whose own word is asked for whole, else one of each word that would do. */
function* toldOf({ own, after }: Asked): Generator<Charted | null, void> {
  if (!STATION_WORDS.some((word) => startsSo(word, after))) return;
  const isWhole = own.length === OWN_LETTERS;
  let [told, looked] = [0, 0];
  for (const named of plantedMaze.stationsNamed(own)) {
    for (const station of named) {
      const isTold =
        station !== null &&
        startsSo(station.name.slice(OWN_LETTERS + 1), after);
      yield isTold ? station : null;
      looked += 1;
      if (isTold) told += 1;
      if (isTold && !isWhole) break;
    }
    if (told >= MOST_TOLD || looked >= MOST_LOOKED) return;
  }
}

/** What `query` may mean, the likelier first: how a name starts, or a word after one alone. */
function askedBy(query: string): Asked[] {
  const [first, after = ''] = query.toLowerCase().match(/[a-z]+/g) ?? [];
  if (first === undefined) return [];
  const byOwn: Asked = { own: first, after };
  if (after !== '') return [byOwn];
  const byAfter: Asked = { own: '', after: first };
  return STATION_WORDS.some((word) => word.toLowerCase() === first)
    ? [byAfter]
    : [byOwn, byAfter];
}

/**
 * The stations `query` may mean, as they are found, and null for each
 * crossroads looked at without finding one, for whoever asks to draw breath at.
 */
export function* stationsCalled(
  query: string,
): Generator<Charted | null, void> {
  let isAnyTold = false;
  for (const asked of askedBy(query)) {
    for (const station of toldOf(asked)) {
      isAnyTold ||= station !== null;
      yield station;
    }
    if (isAnyTold) return;
  }
}

/** The first of them, null where there are none. */
export function firstCalled(query: string): Charted | null {
  for (const station of stationsCalled(query))
    if (station !== null) return station;
  return null;
}
