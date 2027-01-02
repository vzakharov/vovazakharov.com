import type { WithKey } from '@/kernel/shared/typings';

import { memo } from '@/dice/shared/lib/memo';

import { type Room, roomKey } from '../../room';
import {
  type Area,
  areaKey,
  CORNER_AT,
  type Gap,
  gapsOf,
  type Half,
  type Walls,
} from '../../wall';
import type { Stretch } from './sight-lines';

/** What a band has of one area of floor, and how far west and east that goes. */
type Piece = WithKey & { area: Area; across: Stretch };

/**
 * The north or the south half of a row of rooms, from one thing that stands
 * across it to the next. A slanted wall ends in the middle of a side, so one
 * only ever bevels a band's end: a straight line comes into a band once, and
 * sees all along it.
 */
export type Band = {
  half: Half;
  /** Where its north edge is, and its south one. */
  edges: Stretch;
  /** From west to east. */
  parts: readonly Piece[];
};

/** A way out of a band over its north or south edge, and between where on that. */
type Way = { into: Band; within: Stretch };

/** The bands about a room, cut as they are asked for. */
type Bands = {
  /** The bands an area is in, a corner cut off being in one alone. */
  bandsOf: (area: Area) => Band[];
  /** Every way that is not too far out of a band over its north edge, 0, or its south one. */
  waysOf: (band: Band, edge: Half) => readonly Way[];
};

/** How far the room `east` and `south` of the eye's lies from it, at its nearest. */
const offAt = (east: number, south: number): number =>
  Math.hypot(Math.max(0, Math.abs(east) - 1), Math.max(0, Math.abs(south) - 1));

const sorted = (a: number, b: number): Stretch => (a < b ? [a, b] : [b, a]);

/** The half of its room a corner is in. */
const halfOf = ({ corner }: Area): Half | null =>
  corner === null ? null : CORNER_AT[corner].v === 0 ? 0 : 1;

const pieceKey = (area: Area, half: Half): string => `${areaKey(area)}/${half}`;

/** How much of its room's width an area takes, at its widest. */
const widthOf = ({ corner }: Area): Stretch =>
  corner === null ? [0, 1] : CORNER_AT[corner].u === 0 ? [0, 0.5] : [0.5, 1];

/**
 * The bands within `far` room sides of `seat`. Round no point of open floor is
 * there a ring of them, as there is of rooms: two bands that meet do so along
 * all there is between the two things that stand nearest, so there is one way
 * from band to band for each way a line may pass what stands, and no more.
 */
export function bandsAbout(seat: Room, far: number, walls: Walls): Bands {
  const held = new Map<string, Band>();
  const gaps = memo<readonly Gap[]>();
  const ways = memo<readonly Way[]>();

  const placeOf = ({ x, y }: Room) =>
    [Number(x - seat.x), Number(y - seat.y)] as const;
  const gapsAt = (area: Area) =>
    gaps(areaKey(area), () =>
      gapsOf(walls, area).filter(
        ({ into }) => offAt(...placeOf(into.room)) <= far,
      ),
    );

  /** The areas of a band past `area` to its west, 0, or its east, the nearest first. */
  function beside(area: Area, half: Half, side: Half): Area[] {
    const on: Area[] = [];
    for (let last = area; ; ) {
      const gap = gapsAt(last).find(({ left, right }) => {
        const [north, south] = sorted(left.v, right.v);
        return (
          left.u === side &&
          right.u === side &&
          north <= half / 2 &&
          south >= (half + 1) / 2
        );
      });
      if (gap === undefined) return on;
      last = gap.into;
      on.push(last);
    }
  }

  function bandOf(area: Area, half: Half): Band {
    const had = held.get(pieceKey(area, half));
    if (had !== undefined) return had;
    const [, south] = placeOf(area.room);
    const areas = [
      ...beside(area, half, 0).toReversed(),
      area,
      ...beside(area, half, 1),
    ];
    const band: Band = {
      half,
      edges: [south + half / 2, south + (half + 1) / 2],
      parts: areas.map((one) => {
        const [east] = placeOf(one.room);
        const [from, to] = widthOf(one);
        return {
          area: one,
          key: roomKey(one.room),
          across: [east + from, east + to],
        };
      }),
    };
    for (const one of areas) held.set(pieceKey(one, half), band);
    return band;
  }

  /** The ways out of one piece of a band, those over the middle of its room among them. */
  function waysFrom({ area }: Piece, half: Half, edge: Half): Way[] {
    const [east] = placeOf(area.room);
    const beyond: Half = half === 0 ? 1 : 0;
    if (edge !== half) {
      return area.corner === null
        ? [{ into: bandOf(area, beyond), within: [east, east + 1] }]
        : [];
    }
    return gapsAt(area)
      .filter(({ left, right }) => left.v === edge && right.v === edge)
      .map(({ into, left, right }) => {
        const [from, to] = sorted(left.u, right.u);
        return {
          into: bandOf(into, beyond),
          within: [east + from, east + to],
        };
      });
  }

  function waysOver({ half, parts }: Band, edge: Half): Way[] {
    const found: Way[] = [];
    for (const way of parts
      .flatMap((piece) => waysFrom(piece, half, edge))
      .toSorted((a, b) => a.within[0] - b.within[0])) {
      const last = found.at(-1);
      if (last?.into === way.into && last.within[1] === way.within[0]) {
        last.within = [last.within[0], way.within[1]];
      } else found.push(way);
    }
    return found;
  }

  return {
    bandsOf: (area) => {
      const only = halfOf(area);
      return only === null
        ? [bandOf(area, 0), bandOf(area, 1)]
        : [bandOf(area, only)];
    },
    waysOf: (band, edge) => {
      const [first] = band.parts;
      return first === undefined
        ? []
        : ways(`${pieceKey(first.area, band.half)}/${edge}`, () =>
            waysOver(band, edge),
          );
    },
  };
}
