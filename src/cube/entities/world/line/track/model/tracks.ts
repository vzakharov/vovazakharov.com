/**
 * Where the metro's tracks run: along the borders that carry a line, which the
 * lens bends, eased as a railway is, and more so where a line turns. A point of
 * a track is the mean of its border's own points about it, so a leg of a line
 * is told from a border or two to either side of it.
 *
 * Only sums, products, quotients and square roots may enter, as in
 * `floor`'s lens.
 */
import type { Centred, Placed, WithAlong } from '@/scene/shared/lib/plane';

import { memo } from '@/dice/shared/lib/memo';

import {
  borderFrom,
  type Corner,
  cornerAt,
  isInTown,
  lengthBetween,
  placeOfCorner,
  type Spot,
  TOWN,
  wayBetween,
} from '../../grid';
import type { Pass, Town } from '../../network';

/** How many rooms across a region with lines about it is, were nothing bent. */
export const REGION = 64;

/** A corner of the floor's regions, by how many regions are west and north of it. */
export type Crossroads = readonly [i: number, j: number];

/** How many points of a border are read, and how many samples are taken between two of them. */
const READ = { points: 16, between: 4 } as const;

/** How far to either side of it, in rooms along the border, a point of a track is the mean of. */
const EASED = { straight: 21, turning: 42 } as const;
/** How far from a turn, in rooms along the border, the last of its easing is. */
const TURNS = 60;

/** About how many rooms apart a track's points are. */
const APART = 0.5;

/** In rooms along a track. */
export const STATION = {
  /** Half a platform's length. */
  half: 7,
  /** How far short of another line one that ends at it stops: the hall between them. */
  short: 12,
} as const;

/** A stretch of a line from one of its corners to the next, by the town it is in. */
type Leg = Pass & Placed<Spot> & { town: Town };
/** A leg gone along from its first corner on, or back. */
type Going = { on: Leg; isOnward: boolean };

/** What a point of a track is by. */
export const TRACK_BY = { nothing: 0, tunnel: 1, platform: 2 } as const;

/** What is laid along a line, and whether the line ends at its first point, and at its last. */
export type Ended = { ends: readonly [boolean, boolean] };

/**
 * A leg's track: its points, in turn, which way it goes at each, and what each
 * is by, nothing where a line stops short.
 */
export type Track = Ended & {
  points: readonly Spot[];
  ways: readonly Spot[];
  by: Uint8Array;
};

/** A station: its middle, and where the tracks that meet there are, a hall going to each from there. */
export type Station = Centred<Spot> & { halls: readonly Spot[] };

export type Tracks = {
  /** The track along the border that goes east or south of a crossroads; null for one that carries none. */
  trackBy: (from: Crossroads, isUpright: boolean) => Track | null;
  /** The station at a crossroads; null where there is none. */
  stationAt: (at: Crossroads) => Station | null;
};

/** What tracks are laid from. */
export type Towns = {
  /** The town so many towns east and south of the floor's first. */
  townAt: (at: Spot) => Town;
  /** How many towns a side of the floor is. */
  towns: number;
  /** The place on the floor that comes, unbent, `x` rooms east and `y` south of its first. */
  placeOf: (x: number, y: number) => Spot;
};

/** How much a thing `away` of `reach` off counts: 1 for none, easing to 0. */
const fading = (away: number, reach: number): number => {
  const share = away / reach;
  const left = 1 - share * share;
  return share >= 1 ? 0 : left * left;
};

const meanOf = (spots: readonly Spot[]): Spot => [
  spots.reduce((sum, [x]) => sum + x, 0) / spots.length,
  spots.reduce((sum, [, y]) => sum + y, 0) / spots.length,
];

/** A spot of the border about a leg, so many rooms along it from the leg's start. */
type OnBorder = WithAlong & { spotThere: Spot };
/** One that stands for so many rooms of the border about it. */
type Sample = OnBorder & { roomsAbout: number };

/** What is read of a border on one side of a leg: where its turns are, and its end if the line has one there. */
type Read = {
  samples: Sample[];
  turns: number[];
  end: OnBorder | null;
};

const isUprightFrom = ({ line, nthCorner: nth }: Leg): boolean =>
  Math.abs((line.corners[nth + 1] ?? 0) - (line.corners[nth] ?? 0)) !== 1;

const cornersOf = ({
  line,
  nthCorner: nth,
}: Leg): readonly [Corner, Corner] => {
  const [from, to] = [line.corners[nth], line.corners[nth + 1]];
  if (from === undefined || to === undefined) {
    throw new RangeError(`A line has no leg ${nth}`);
  }
  return [from, to];
};

export function tracks({ townAt, towns, placeOf }: Towns): Tracks {
  const borders = memo<readonly Spot[]>(2 ** 10);
  const laid = memo<Track>(2 ** 10);
  const stations = memo<Station | null>(2 ** 10);

  /** The points of a leg's border, from its first corner to its second. */
  function borderOf(leg: Leg): readonly Spot[] {
    const [from, to] = cornersOf(leg);
    const isUpright = isUprightFrom(leg);
    const [x, y] = placeOfCorner(Math.min(from, to));
    const [i, j] = [TOWN * leg.at[0] + x, TOWN * leg.at[1] + y];
    const spots = borders(`${i}/${j}/${isUpright}`, () =>
      Array.from({ length: READ.points + 1 }, (_, nth) => {
        const on = (nth * REGION) / READ.points;
        return placeOf(
          REGION * i + (isUpright ? 0 : on),
          REGION * j + (isUpright ? on : 0),
        );
      }),
    );
    return from < to ? spots : spots.toReversed();
  }

  /** The leg a line goes on by after one, into the next town where it leaves its own; null at its end. */
  function beyond({ on: leg, isOnward }: Going): Going | null {
    const { at, line, nthCorner: nth } = leg;
    const next = isOnward ? nth + 1 : nth - 1;
    if (next >= 0 && next < line.corners.length - 1) {
      return { on: { ...leg, nthCorner: next }, isOnward };
    }
    const end = cornersOf(leg)[isOnward ? 1 : 0];
    if (isInTown(end)) return null;
    const [x, y] = placeOfCorner(end);
    const over = (on: number): number => (on === 0 ? -1 : on === TOWN ? 1 : 0);
    const beside: Spot = [at[0] + over(x), at[1] + over(y)];
    if (beside.some((on) => on < 0 || on >= towns)) return null;
    const town = townAt(beside);
    const [pass] =
      town.at.get(cornerAt(x - TOWN * over(x), y - TOWN * over(y))) ?? [];
    if (pass === undefined) {
      throw new Error(`No line goes on into town (${beside.join(', ')})`);
    }
    const isFirst = pass.nthCorner === 0;
    return {
      on: {
        ...pass,
        at: beside,
        town,
        nthCorner: isFirst ? 0 : pass.nthCorner - 1,
      },
      isOnward: isFirst,
    };
  }

  /** Reads the border on from the end of `going`, so many rooms along, as far as easing and turns reach. */
  function readOn(going: Going, along: number): Read {
    const read: Read = { samples: [], turns: [], end: null };
    let [at, from]: [Going, number] = [going, along];
    for (;;) {
      const next = beyond(at);
      const spots = borderOf(at.on);
      const end = spots.at(at.isOnward ? -1 : 0);
      if (next === null) {
        if (end !== undefined) read.end = { spotThere: end, along: from };
        return read;
      }
      if (isUprightFrom(next.on) !== isUprightFrom(at.on))
        read.turns.push(from);
      if (from - along > TURNS) return read;
      const on = borderOf(next.on);
      from = sampled(next.isOnward ? on : on.toReversed(), from, read.samples);
      at = next;
    }
  }

  function trackOf(leg: Leg): Track {
    const samples: Sample[] = [];
    const long = sampled(borderOf(leg), 0, samples);
    const after = readOn({ on: leg, isOnward: true }, long);
    const before = readOn({ on: leg, isOnward: false }, 0);
    samples.push(
      ...after.samples,
      ...before.samples.map((one) => ({ ...one, along: -one.along })),
    );
    const turns = [...after.turns, ...before.turns.map((along) => -along)];
    const ends = [
      after.end,
      before.end && { ...before.end, along: -before.end.along },
    ].filter((end) => end !== null);
    // Mirrored about an end, a border is eased to a track that ends where it does.
    const mirrored = ends.flatMap(({ spotThere: [x, y], along }) =>
      samples.map((one) => ({
        ...one,
        spotThere: [
          2 * x - one.spotThere[0],
          2 * y - one.spotThere[1],
        ] as const,
        along: 2 * along - one.along,
      })),
    );
    const all = [...samples, ...mirrored];
    const count = Math.ceil(long / APART);
    const at = (along: number): Spot => easedAt(along, all, turns);
    const points = Array.from({ length: count + 1 }, (_, nth) =>
      at((nth * long) / count),
    );
    // Told alike at a corner from the leg before it and from the one after.
    const wayAt = (along: number): Spot =>
      wayBetween(at(along - APART), at(along + APART));
    const ways = points.map((_, nth) => {
      const [from, to] = [points[nth - 1], points[nth + 1]];
      return from === undefined || to === undefined
        ? wayAt((nth * long) / count)
        : wayBetween(from, to);
    });
    // A border winds about its track, so platforms are measured out along that.
    let gone = 0;
    const alongs = points.map(
      (spot, nth) => (gone += lengthBetween(spot, points[nth - 1] ?? spot)),
    );
    const isBy = standingBy(leg, gone);
    return {
      points,
      ways,
      by: Uint8Array.from(alongs, (along) => isBy(along)),
      ends: [
        beyond({ on: leg, isOnward: false }) === null,
        beyond({ on: leg, isOnward: true }) === null,
      ],
    };
  }

  const trackAlong = (leg: Leg): Track =>
    laid([...leg.at, ...cornersOf(leg)].join('/'), () => trackOf(leg));

  const trackBy: Tracks['trackBy'] = ([i, j], isUpright) => {
    const at = [Math.floor(i / TOWN), Math.floor(j / TOWN)] as const;
    if (at.some((on) => on < 0 || on >= towns)) return null;
    const town = townAt(at);
    const corner = cornerAt(i - TOWN * at[0], j - TOWN * at[1]);
    const pass = town.along.get(borderFrom(corner, isUpright));
    return pass === undefined ? null : trackAlong({ at, town, ...pass });
  };

  /** Where the track of `pass`, a line at a corner, is there: its last point by anything where it ends. */
  function spotAt(at: Spot, town: Town, { line, nthCorner: nth }: Pass): Spot {
    const isLast = nth === line.corners.length - 1;
    const { points, by } = trackAlong({
      at,
      town,
      line,
      nthCorner: isLast ? nth - 1 : nth,
    });
    const there = points.filter((_, one) => by[one] !== TRACK_BY.nothing);
    const spot = there.at(isLast ? -1 : 0);
    if (spot === undefined) throw new Error('A line with no track');
    return spot;
  }

  const stationAt: Tracks['stationAt'] = ([i, j]) =>
    stations(`${i}/${j}`, () => {
      // A corner on a side of a town is the next one's too, which tells the same.
      const inTown = (on: number): number =>
        Math.min(towns - 1, Math.floor(on / TOWN));
      const at = [inTown(i), inTown(j)] as const;
      const town = townAt(at);
      const passes = town.at.get(cornerAt(i - TOWN * at[0], j - TOWN * at[1]));
      if (passes === undefined) return null;
      if (!passes.some(({ line, nthCorner }) => line.stops.has(nthCorner)))
        return null;
      const spots = passes.map((pass) => spotAt(at, town, pass));
      return { centre: meanOf(spots), halls: spots.length > 1 ? spots : [] };
    });

  return { trackBy, stationAt };
}

/** Puts samples of the border through `spots` into `into`, the first of them `from` along; gives where the last is. */
function sampled(spots: readonly Spot[], from: number, into: Sample[]): number {
  let along = from;
  for (const [nth, b] of spots.entries()) {
    const a = spots[nth - 1];
    if (a === undefined) continue;
    const long = lengthBetween(a, b);
    for (let one = 0; one < READ.between; one += 1) {
      const share = (one + 0.5) / READ.between;
      into.push({
        spotThere: [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share],
        along: along + long * share,
        roomsAbout: long / READ.between,
      });
    }
    along += long;
  }
  return along;
}

/** The point of a track `along` its border, whose lines turn at `turns`. */
function easedAt(
  along: number,
  samples: readonly Sample[],
  turns: readonly number[],
): Spot {
  const turning = Math.max(
    0,
    ...turns.map((turn) => fading(Math.abs(turn - along), TURNS)),
  );
  const reach = EASED.straight + (EASED.turning - EASED.straight) * turning;
  let [x, y, sum] = [0, 0, 0];
  for (const sample of samples) {
    const weight =
      sample.roomsAbout * fading(Math.abs(sample.along - along), reach);
    if (weight === 0) continue;
    x += sample.spotThere[0] * weight;
    y += sample.spotThere[1] * weight;
    sum += weight;
  }
  return [x / sum, y / sum];
}

/** Which of two things a point is by goes first: nothing at all, then a platform. */
const rankOf = (by: number): number => (by === TRACK_BY.nothing ? 3 : by);

/** What a leg's track is by, so many rooms along it, all of it being `long`. */
function standingBy(
  { town, line, nthCorner: nth }: Leg,
  long: number,
): (along: number) => number {
  const ends = [nth, nth + 1].map((one) => {
    const corner = line.corners[one] ?? 0;
    const isEnd =
      isInTown(corner) && (one === 0 || one === line.corners.length - 1);
    const isShared = (town.at.get(corner)?.length ?? 0) > 1;
    const short = isEnd && isShared ? STATION.short : 0;
    const platform = short + (isEnd ? 2 : 1) * STATION.half;
    return { short, platform: line.stops.has(one) ? platform : 0 };
  });
  return (along) => {
    const [by]: number[] = ends
      .map(({ short, platform }, end) => {
        const away = end === 0 ? along : long - along;
        if (away < short) return TRACK_BY.nothing;
        return away < platform ? TRACK_BY.platform : TRACK_BY.tunnel;
      })
      .toSorted((a, b) => rankOf(b) - rankOf(a));
    return by ?? TRACK_BY.tunnel;
  };
}
