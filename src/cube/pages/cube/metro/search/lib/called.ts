import type { Charted } from '@/cube/entities/world';
import { plantedMaze } from '@/cube/features/player';

/** How many letters a station's own word has. */
const OWN_LETTERS = 6;

/** How many stations are told of where there would be more. */
const MOST_TOLD = 6;

/** How many are looked for, there or not, before giving up on finding more. */
const MOST_LOOKED = 1500;

/**
 * The stations whose own word starts as the first of `query` does, as they are
 * found: every one where that is the whole of it, else one of each word. Null
 * stands for each looked for that is not there, for whoever asks to draw breath
 * at.
 */
export function* stationsCalled(
  query: string,
): Generator<Charted | null, void> {
  const own = /[a-z]+/.exec(query.toLowerCase())?.[0];
  if (own === undefined) return;
  let [told, looked] = [0, 0];
  for (const named of plantedMaze.stationsNamed(own)) {
    for (const station of named) {
      yield station;
      looked += 1;
      if (station === null) continue;
      told += 1;
      if (own.length < OWN_LETTERS) break;
    }
    if (told >= MOST_TOLD || looked >= MOST_LOOKED) return;
  }
}

/** The first of them, null where there are none. */
export function firstCalled(query: string): Charted | null {
  for (const station of stationsCalled(query))
    if (station !== null) return station;
  return null;
}
