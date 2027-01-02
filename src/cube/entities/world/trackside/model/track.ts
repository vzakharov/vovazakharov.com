import { pick } from '@/kernel/shared/lib/collections';

import { METRE } from '@/cube/shared/lib/room-shape';

import { BED, betweenSpots, type Convex, stripAlong } from '../../footing';
import { type Span, TRACK } from '../../line';
import type { Quad, Room } from '../../room';
import { blockOver, type Made } from './solid';

/** A rail, in metres: how wide it is, and between what heights over the bed. */
const RAIL = { across: 0.07, rises: [0.05, 0.225], paint: 0x8d_87_80 } as const;

/** A rail over to the other track: under the top of those it leaves and comes to. */
const CROSSING = { ...RAIL, rises: [0.05, 0.22] } as const;

/** A rail's middle from its track's. */
const GAUGE_HALF = 0.7525;

/** The bars of a track, in metres, `at` counted towards the tunnel's middle. */
const RAILS = [
  { ...RAIL, at: -GAUGE_HALF },
  { ...RAIL, at: GAUGE_HALF },
];
/** The live rail's cover, the rail under it out of sight. */
const LIVE = {
  at: 1.35,
  across: 0.2,
  rises: [0.12, 0.31],
  paint: 0x9a_7f_3c,
} as const;

const SLEEPER = {
  apart: 0.65 * METRE,
  wide: 0.25 * METRE,
  long: 2 * TRACK.half,
  high: 0.06 * METRE,
  paint: 0x58_53_4b,
} as const;

/** What a track that ends does so at, in metres over the bed. */
const STOP = {
  deep: 0.3,
  wide: 2.2,
  low: 0.55,
  high: 0.95,
  paint: 0x8c_1c_14,
} as const;

type Strip = ReturnType<typeof stripAlong>;

/** What of a strip along a span is between two shares of its length. */
const crossed = ([a, b, c, d]: Strip, from: number, to: number): Convex => [
  betweenSpots(a, b, from),
  betweenSpots(a, b, to),
  betweenSpots(d, c, to),
  betweenSpots(d, c, from),
];

/** The sides of a strip along a span that go its way, and those across it. */
const LONG_SIDES = [0, 2];
const CROSS_SIDES = [1, 3];

/** The sleepers under `bed`, which from afar have no sides to them. */
function sleepers(
  bed: Strip,
  long: number,
  room: Room,
  isNear: boolean,
): Quad[] {
  const count = Math.max(1, Math.round(long / SLEEPER.apart));
  const half = SLEEPER.wide / long / 2;
  const concrete: Made = { room, surface: 'trim', ...pick(SLEEPER, 'paint') };
  return Array.from({ length: count }, (_, nth) => {
    const share = (nth + 0.5) / count;
    return blockOver(
      crossed(bed, share - half, share + half),
      [BED, BED + SLEEPER.high],
      concrete,
      isNear ? CROSS_SIDES : [],
    );
  }).flat();
}

/** A bar of a track laid over `strip`, a rail or the cover of one. */
const laidOver = (
  strip: Strip,
  { rises: [low, high], paint }: typeof CROSSING | typeof LIVE | typeof RAIL,
  room: Room,
): Quad[] =>
  blockOver(
    strip,
    [BED + low * METRE, BED + high * METRE],
    { room, surface: 'metal', paint },
    LONG_SIDES,
  );

/** The rails over from either track to the other, where trains cross over along `span`. */
function crossings(span: Span, room: Room): Quad[] {
  const shares = span.crossed;
  if (shares === null) return [];
  return [-1, 1].flatMap((side) =>
    [-GAUGE_HALF, GAUGE_HALF].flatMap((off) => {
      const stripBy = (share: number): Strip => {
        const middle = side * TRACK.off * (1 - 2 * share) + off * METRE;
        const half = (CROSSING.across * METRE) / 2;
        return stripAlong(span, room, [middle - half, middle + half]);
      };
      const [near, far] = [stripBy(shares[0]), stripBy(shares[1])];
      return laidOver([near[0], far[1], far[2], near[3]], CROSSING, room);
    }),
  );
}

/**
 * The two tracks along `span`, in the frame of `room`: rails, the cover of the
 * live one, and sleepers; and what they stop at where the line ends. Where
 * trains cross over, both lie on the same sleepers, and the live rail has a
 * gap for the wheels.
 */
export function tracks(span: Span, room: Room, isNear: boolean): Quad[] {
  const { from, to, ends, crossed: shares } = span;
  const long = Math.hypot(to.at[0] - from.at[0], to.at[1] - from.at[1]);
  const isCrossed = shares !== null;
  const both = TRACK.off + TRACK.half;
  const shared = isCrossed
    ? sleepers(stripAlong(span, room, [-both, both]), long, room, isNear)
    : [];
  const beside = [-1, 1].flatMap((side) => {
    const middle = side * TRACK.off;
    const strip = (off: number, wide: number): Strip =>
      stripAlong(span, room, [
        middle + off - wide / 2,
        middle + off + wide / 2,
      ]);
    return [
      ...(isCrossed
        ? []
        : sleepers(strip(0, SLEEPER.long), long, room, isNear)),
      ...[...RAILS, ...(isCrossed ? [] : [LIVE])].flatMap((bar) =>
        laidOver(strip(-side * bar.at * METRE, bar.across * METRE), bar, room),
      ),
      ...ends.flatMap((isEnd, nth) => {
        if (!isEnd) return [];
        const deep = (STOP.deep * METRE) / long;
        return blockOver(
          crossed(
            strip(0, STOP.wide * METRE),
            nth === 0 ? 0 : 1 - deep,
            nth === 0 ? deep : 1,
          ),
          [BED + STOP.low * METRE, BED + STOP.high * METRE],
          { room, surface: 'metal', ...pick(STOP, 'paint') },
        );
      }),
    ];
  });
  return [...shared, ...beside, ...crossings(span, room)];
}
