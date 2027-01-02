import { METRE } from '@/cube/shared/lib/room-shape';

import type { Crossing, Span } from '../../line';
import { TRACK_CLEAR } from '../../metro';
import type { InRoom, Room } from '../../room';
import { type Convex, isInReach, shared, WHOLE_ROOM, without } from './convex';

/** How far from the middle of its tunnel's tracks the edge of a platform is. */
export const PIT_HALF = TRACK_CLEAR;

/** Where a tunnel's two tracks are: how far the middle of either is from the tunnel's, and how far its sleepers reach each way from that. */
export const TRACK = { off: 1.9 * METRE, half: 1.2 * METRE } as const;

/** What a platform is laid with along its edge, from so far off it to so far. */
const LAID_ALONG = {
  /** The stone it ends on. */
  coping: [0, 0.3 * METRE],
  /** The studded strip to stand behind. */
  strip: [0.45 * METRE, 0.8 * METRE],
} as const;

/** What is some part of a room's floor. */
export type Shaped = { shape: Convex };

/** A part of a floor laid with something else than the rest of it. */
export type Mark = Shaped & { as: keyof typeof LAID_ALONG };

/**
 * What is along `span` between so far to the right of its line and so far, in
 * the frame of `room`: its left side first, going the line's way.
 */
export function stripAlong(
  { from, to }: Span,
  { x, y }: Room,
  [left, right]: readonly [number, number],
): readonly [InRoom, InRoom, InRoom, InRoom] {
  const [west, north] = [Number(x), Number(y)];
  const beside = ({ at, way }: Crossing, off: number): InRoom => ({
    u: at[0] - west - way[1] * off,
    v: at[1] - north + way[0] * off,
  });
  return [
    beside(from, left),
    beside(to, left),
    beside(to, right),
    beside(from, right),
  ];
}

/** What the edges of the `pits` about `spans` are laid with in `room`, no part of it twice and none of it over a pit. */
export function marksBy(
  spans: readonly Span[],
  pits: readonly Convex[],
  room: Room,
): Mark[] {
  const marks: Mark[] = [];
  for (const as of ['coping', 'strip'] as const) {
    const [near, far] = LAID_ALONG[as];
    for (const span of spans) {
      for (const reach of [
        [PIT_HALF + near, PIT_HALF + far],
        [-PIT_HALF - far, -PIT_HALF - near],
      ] as const) {
        const along = stripAlong(span, room, reach);
        const whole = isInReach(along) ? shared(WHOLE_ROOM, along) : null;
        if (whole === null) continue;
        let left: readonly Convex[] = [whole];
        for (const taken of [...pits, ...marks.map(({ shape }) => shape)])
          left = without(left, taken);
        marks.push(...left.map((shape) => ({ shape, as })));
      }
    }
  }
  return marks;
}
