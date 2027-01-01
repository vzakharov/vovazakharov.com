import { median, spaced, spectraWhole } from '../../spectrum';
import {
  BAND_COUNT,
  type Banded,
  bandsOf,
  levelled,
  ringingOver,
  ringingTogether,
  SHARES,
  WIDE_LOOK,
} from './bands';
import { SAID_AT, STILL_MOUTH, toneOf } from './tone';

/** A shape of the mouth: its three resonances in hertz, and how damped the upper two are. */
export type Mouth = Record<'f1' | 'f2' | 'f3' | 'damp', number>;

/** A mouth, and what it takes to find it by its sound. */
export type Shape = Banded & {
  mouth: Mouth;
  /** The logarithms of the mouth's own numbers, by which one is far from another. */
  logs: readonly [number, number, number, number];
};

/** How damped the upper two resonances may be: open, half shut, and through the nose. */
const DAMPS = [1, 3, 10] as const;

/** The highest first resonance of a mouth so shut that the rest is damped. */
const SHUT = 420;

/** Widths the first three resonances ring at, undamped, in hertz. */
export const RINGING_WIDTHS = [70, 100, 150] as const;

/** Where the corners of the mouth meet: by its first resonance, and by its second. */
const F1_EDGES = [320, 420, 550, 700];
const F2_EDGES = [900, 1200, 1500, 1800, 2150];

const over = (value: number, edges: readonly number[]): number =>
  edges.filter((edge) => value >= edge).length;

/** Which corner of the mouth a shape is in; whatever is damped is in others of its own. */
const mouthCornerOf = ({ f1, f2, damp }: Mouth): number =>
  2 * (over(f1, F1_EDGES) * (F2_EDGES.length + 1) + over(f2, F2_EDGES)) +
  (damp > 1 ? 1 : 0);

/** What the folds and the resonances no vowel moves add to each band, heard once through a mouth that is known. */
function sourceBands(): Float64Array {
  const heard = spectraWhole(toneOf(200, { voicing: 1 }), WIDE_LOOK)
    .slice(20, -20)
    .map((spectrum) => bandsOf(spectrum));
  const [first, second, third] = RINGING_WIDTHS;
  const { f1, f2, f3 } = STILL_MOUTH;
  const known = ringingTogether(
    ringingOver(SAID_AT, f1, first),
    ringingOver(SAID_AT, f2, second),
    ringingOver(SAID_AT, f3, third),
  );
  return known.map(
    (db, b) =>
      heard.reduce((sum, bands) => sum + (bands[b] ?? 0), 0) / heard.length -
      db,
  );
}

/** Resonances `width` wide at each of `values`, by how damped. */
const rung = (values: readonly number[], width: number) =>
  values.map((hertz) => ({
    hertz,
    by: DAMPS.map((damp) => ringingOver(SAID_AT, hertz, width * damp)),
  }));

function everyShape(): Shape[] {
  const source = sourceBands();
  const [one, two, three] = RINGING_WIDTHS;
  const lows = spaced(230, 950, 20).map((hertz) => ({
    hertz,
    ring: ringingOver(SAID_AT, hertz, one),
  }));
  const mids = rung(spaced(650, 2600, 28), two);
  const highs = rung(spaced(1700, 3300, 12), three);
  return lows.flatMap(({ hertz: f1, ring }) =>
    mids
      .filter(({ hertz: f2 }) => f2 > 1.25 * f1)
      .flatMap(({ hertz: f2, by: second }) =>
        highs
          .filter(({ hertz: f3 }) => f3 > 1.12 * f2)
          .flatMap(({ hertz: f3, by: third }) =>
            DAMPS.flatMap((damp, d): Shape[] => {
              const [mid, high] = [second[d], third[d]];
              if (mid === undefined || high === undefined) return [];
              if (damp !== 1 && f1 >= SHUT) return [];
              return [
                {
                  mouth: { f1, f2, f3, damp },
                  logs: [
                    Math.log(f1),
                    Math.log(f2),
                    Math.log(f3),
                    Math.log(damp),
                  ],
                  bands: levelled(
                    ringingTogether(ring, mid, high).map(
                      (db, b) => db + (source[b] ?? 0),
                    ),
                  ),
                },
              ];
            }),
          ),
      ),
  );
}

/** Every shape the mouth can take, laid out to be searched. */
export type Mouths = {
  known: readonly Shape[];
  /** How many corners of the mouth there are. */
  corners: number;
  /**
   * The nearest shape to `heard` in every corner, into `picks`, and by how
   * much each misses, into `misses`.
   */
  nearest: (
    heard: Float64Array,
    picks: Int32Array,
    misses: Float64Array,
  ) => void;
};

function laidOut(): Mouths {
  const known = everyShape();
  const names = [
    ...new Set(known.map(({ mouth }) => mouthCornerOf(mouth))),
  ].toSorted((a, b) => a - b);
  const corner = Uint8Array.from(known, ({ mouth }) =>
    names.indexOf(mouthCornerOf(mouth)),
  );
  // The search runs over thousands of shapes a frame, so they lie end to end.
  const heavy = new Float64Array(known.length * BAND_COUNT);
  const own = new Float64Array(known.length);
  for (const [s, { bands }] of known.entries()) {
    for (const [b, db] of bands.entries()) {
      const share = SHARES[b] ?? 0;
      heavy[s * BAND_COUNT + b] = db * share;
      own[s] = (own[s] ?? 0) + db ** 2 * share;
    }
  }
  return {
    known,
    corners: names.length,
    nearest: (heard, picks, misses) => {
      let mine = 0;
      for (const [b, db] of heard.entries()) mine += db ** 2 * (SHARES[b] ?? 0);
      misses.fill(Number.POSITIVE_INFINITY);
      for (let s = 0, at = 0; s < own.length; s += 1, at += BAND_COUNT) {
        let both = 0;
        for (let b = 0; b < BAND_COUNT; b += 1) {
          both += (heard[b] ?? 0) * (heavy[at + b] ?? 0);
        }
        const miss = mine + (own[s] ?? 0) - 2 * both;
        const c = corner[s] ?? 0;
        if (miss < (misses[c] ?? 0)) {
          misses[c] = miss;
          picks[c] = s;
        }
      }
    },
  };
}

let known: Mouths | null = null;

/** The mouths speech is looked up in, worked out the first time they are asked for: a part of a second. */
export const mouths = (): Mouths => (known ??= laidOut());

/** The middle of `values`, but for the frames in which a sound starts and ends. */
export const steadily = (values: readonly number[]): number =>
  median(values.slice(20, -10));
