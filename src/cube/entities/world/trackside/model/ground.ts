import type { Vec3 } from '@/gpu/shared/view';

import { METRE } from '@/cube/shared/lib/room-shape';

import {
  BED,
  betweenSpots,
  type Convex,
  type Flight,
  flightReach,
  type Footing,
  patchBy,
  railsOf,
  type Segment,
  STEPS_DOWN,
  without,
} from '../../footing';
import { box, type Quad, type Room } from '../../room';
import { blockOver, lying, type Made, upright } from './solid';

/** How a flight's handrails are made. */
const HANDRAIL = {
  /** Its bars' heights over the steps, the top one's last. */
  bars: [0.5 * METRE, 0.95 * METRE],
  thick: 0.035 * METRE,
  paint: 0xb8_8a_12,
} as const;

const CONCRETE = 0x6b_67_5e;
/** What a platform's edge is laid with: pale stone, and the yellow every station has. */
const MARK_PAINT = { coping: 0xa4_a0_96, strip: 0xc8_9a_14 } as const;

/** The steps of a flight, and the landing they go down from, each a block on the bed. */
function steps(flight: Flight, room: Room): Quad[] {
  const { side, landing, isShared } = flight;
  const { along } = flightReach(flight);
  const made: Made = { room, surface: 'trim', paint: CONCRETE };
  // A landing two flights share goes on into the corner they are both by.
  const wide = isShared ? ([0, along[1]] as const) : along;
  return [
    ...(landing > 0
      ? blockOver(patchBy(side, wide, [0, landing]), [BED, 0], made)
      : []),
    ...Array.from({ length: STEPS_DOWN.treads }, (_, nth) => {
      const near = landing + nth * STEPS_DOWN.tread;
      return blockOver(
        patchBy(side, along, [near, near + STEPS_DOWN.tread]),
        [BED, (BED * (nth + 1)) / (STEPS_DOWN.treads + 1)],
        made,
      );
    }).flat(),
  ];
}

/** A handrail over `rail`, whose foot is level to the share `turn` of it, and on the bed at its end. */
function handrail({ a, b }: Segment, turn: number, room: Room): Quad[] {
  const { bars, thick, paint } = HANDRAIL;
  const [, top] = bars;
  const middle = betweenSpots(a, b, turn);
  const long = Math.hypot(b.u - a.u, b.v - a.v);
  const way: Vec3 = [(b.u - a.u) / long, 0, (b.v - a.v) / long];
  const across: Vec3 = [-way[2] * thick, 0, way[0] * thick];
  const up = (by: number): Vec3 => [0, by, 0];
  const at = ({ u, v }: Segment['a'], high: number): Vec3 => [
    u - across[0] / 2,
    high,
    v - across[2] / 2,
  ];
  const bar = (from: Vec3, to: Vec3): Quad[] =>
    box(
      from,
      [[to[0] - from[0], to[1] - from[1], to[2] - from[2]], up(thick), across],
      room,
      'metal',
      paint,
    );
  const posts = [
    ...(turn > 0 ? [{ foot: a, low: 0 }] : []),
    { foot: middle, low: 0 },
    { foot: b, low: BED },
  ].flatMap(({ foot, low }) =>
    box(
      at(foot, low),
      [[way[0] * thick, 0, way[2] * thick], up(top), across],
      room,
      'metal',
      paint,
    ),
  );
  return [
    ...posts,
    ...bars.flatMap((high) => [
      ...(turn > 0 ? bar(at(a, high), at(middle, high)) : []),
      ...bar(at(middle, high), at(b, high + BED)),
    ]),
  ];
}

const handrails = (flight: Flight, room: Room): Quad[] => {
  const { landing, isShared } = flight;
  const { out } = flightReach(flight);
  const turn = isShared ? 0 : landing / out[1];
  return railsOf(flight).flatMap((rail) => handrail(rail, turn, room));
};

/**
 * What is underfoot in a room that is not one plain level, in its own frame:
 * the floor, what its platforms' edges are laid with, and the bed, `hole` cut
 * from either; the faces between the two; and the steps.
 */
export const ground = (
  { raised, sunk, edges, marks, flights }: Footing,
  hole: Convex | null,
  room: Room,
): Quad[] => {
  const floor: Made = { room, surface: 'floor' };
  const left = (shapes: readonly Convex[]): readonly Convex[] =>
    hole === null ? shapes : without(shapes, hole);
  let plain = raised;
  for (const { shape } of marks) plain = without(plain, shape);
  return [
    ...left(plain).flatMap((shape) => lying(shape, 0, floor)),
    ...marks.flatMap(({ shape, as }) =>
      left([shape]).flatMap((one) =>
        lying(one, 0, { ...floor, paint: MARK_PAINT[as] }),
      ),
    ),
    ...left(sunk).flatMap((shape) => lying(shape, BED, floor)),
    ...edges.map((edge) =>
      upright(edge, [BED, 0], true, { room, surface: 'wall' }),
    ),
    ...flights.flatMap((flight) => [
      ...steps(flight, room),
      ...handrails(flight, room),
    ]),
  ];
};
