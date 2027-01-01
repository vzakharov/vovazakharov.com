import { pick } from '@/kernel/shared/lib/collections';

import type { Placed, Wide } from '@/scene/shared/lib/plane';

import { METRE } from '@/cube/shared/lib/room-shape';

import { BED, betweenSpots, type Convex, stripAlong } from '../../footing';
import type { Span } from '../../line';
import type { Quad, Room } from '../../room';
import { blockOver, type Made } from './solid';

/** How far either track's middle is from the middle of their tunnel. */
const TRACK_OFF = 1.9 * METRE;

/** A bar laid all along a track: at how far off the track's middle it is, how wide, and between what heights over the bed. */
type Bar = Placed<number> & Wide & { rises: readonly [number, number] };

const RAIL = { across: 0.07, rises: [0.05, 0.225] } as const;

/** A rail's middle from its track's. */
const GAUGE_HALF = 0.7525;

/** The bars of a track, in metres, `off` to the side the tunnel's middle is on. */
const BARS: ReadonlyArray<Bar & { paint: number }> = [
  { ...RAIL, at: -GAUGE_HALF, paint: 0x8d_87_80 },
  { ...RAIL, at: GAUGE_HALF, paint: 0x8d_87_80 },
  // The live rail's cover, the rail under it out of sight.
  { at: 1.35, across: 0.2, rises: [0.12, 0.31], paint: 0x9a_7f_3c },
];

const SLEEPER = {
  apart: 0.65 * METRE,
  wide: 0.25 * METRE,
  long: 2.4 * METRE,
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

/**
 * The two tracks along `span`, in the frame of `room`: rails, the cover of the
 * live one, and sleepers, which from afar have no sides to them; and what
 * they stop at where the line ends.
 */
export function tracks(span: Span, room: Room, isNear: boolean): Quad[] {
  const { from, to, ends } = span;
  const long = Math.hypot(to.at[0] - from.at[0], to.at[1] - from.at[1]);
  const count = Math.max(1, Math.round(long / SLEEPER.apart));
  const half = SLEEPER.wide / long / 2;
  return [-1, 1].flatMap((side) => {
    const middle = side * TRACK_OFF;
    const strip = (off: number, wide: number): Strip =>
      stripAlong(span, room, [
        middle + off - wide / 2,
        middle + off + wide / 2,
      ]);
    const bed = strip(0, SLEEPER.long);
    const concrete: Made = {
      room,
      surface: 'trim',
      ...pick(SLEEPER, 'paint'),
    };
    return [
      ...Array.from({ length: count }, (_, nth) => {
        const share = (nth + 0.5) / count;
        return blockOver(
          crossed(bed, share - half, share + half),
          [BED, BED + SLEEPER.high],
          concrete,
          isNear ? CROSS_SIDES : [],
        );
      }).flat(),
      ...BARS.flatMap(({ at, across, rises: [low, high], paint }) =>
        blockOver(
          strip(-side * at * METRE, across * METRE),
          [BED + low * METRE, BED + high * METRE],
          { room, surface: 'metal', paint },
          LONG_SIDES,
        ),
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
}
