import { pick } from '@/kernel/shared/lib/collections';
import type { Sized, WithWidth } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import {
  type Cell,
  type Corner,
  CORNER_AT,
  CORNERS,
  type InRoom,
  type Room,
  SIDE_MIDDLE,
  stepped,
  STEPS,
  turnedCorner,
} from '@/cube/entities/world';

import { isShown, type MapView, placeOf, resized, squareOf } from '../../chart';
import type { AslantAt } from './aslant';
import type { Bought, Whose } from './bought';
import type { OnCanvas } from './lit-shape';

/** A stretch of the line about rooms bought side by side by one player: half a room's side, or a slanted wall. */
export type Border = Whose & WithWidth & { stroke: readonly [Point, Point] };

/** The share of a lone room's side its border takes, clear of the walls. */
const BORDERED = 0.72;

/** The fewest pixels a lone room's border takes a side, however small the room. */
const LEAST = { own: 7, theirs: 5 };

/**
 * How far inside the edge of a corner behind a slanted wall its border goes at
 * most, as a share of a room's side, where none of the floor beside it is its
 * owner's: half as far as its middle, that of a room being further.
 */
const LONE_OFF = 0.07;

/** A piece of the floor of a square: its corners in that square's frame, clockwise. */
type Piece = OnCanvas & { of: Cell; corners: readonly InRoom[] };

/** A stretch of the edge of some pieces, clockwise about them: the keys of the grid's points it goes between, where the second is on the canvas, and which way it goes, a room side being two. */
type Stretch = Record<'first' | 'second', string> &
  Record<'end' | 'way', Point>;

/** The key of a point of the floor's grid, or of one halfway between two of them. */
const pointKey = ({ x, y }: Cell, { u, v }: InRoom): string =>
  [x * 2n + BigInt(2 * u), y * 2n + BigInt(2 * v)].join('/');

function* stretchesOf({ of, at, corners }: Piece): Generator<Stretch> {
  for (const [i, from] of corners.entries()) {
    const to = corners[(i + 1) % corners.length] ?? from;
    yield {
      first: pointKey(of, from),
      second: pointKey(of, to),
      end: { x: at.left + to.u * at.side, y: at.top + to.v * at.side },
      way: { x: 2 * (to.u - from.u), y: 2 * (to.v - from.v) },
    };
  }
}

/** The edge of `pieces` taken together: what two of them share, each has the other way round. */
function edgeOf(pieces: readonly Piece[]): Stretch[] {
  const edge = new Map<string, Stretch>();
  for (const piece of pieces) {
    for (const stretch of stretchesOf(piece)) {
      const { first, second } = stretch;
      if (!edge.delete(`${second} ${first}`))
        edge.set(`${first} ${second}`, stretch);
    }
  }
  return [...edge.values()];
}

/** How far right `next` turns from `way`, in radians, left being below zero. */
const turnTo = (way: Point, next: Point): number =>
  Math.atan2(way.x * next.y - way.y * next.x, way.x * next.x + way.y * next.y);

/** What lies straight to the right of a stretch, a pixel off: the inside. */
function inwardOf({ way: { x, y } }: Stretch): Point {
  const long = Math.hypot(x, y);
  return { x: -y / long, y: x / long };
}

/**
 * The lines `inset` pixels inside the edge of `pieces` taken together: round
 * each part of them on its own, two that meet at a point alone being apart, and
 * round the holes in them.
 */
function outlineWithin(
  pieces: readonly Piece[],
  inset: number,
): Array<Border['stroke']> {
  const edge = edgeOf(pieces);
  const onFrom = Map.groupBy(edge, ({ first }) => first);
  const turns = edge.map((stretch) => {
    const { second, end, way } = stretch;
    // The sharpest turn to the right is the one that stays with its own part.
    const [next = stretch] = (onFrom.get(second) ?? []).toSorted(
      (one, other) => turnTo(way, other.way) - turnTo(way, one.way),
    );
    const [here, there] = [inwardOf(stretch), inwardOf(next)];
    const reach = inset / (1 + here.x * there.x + here.y * there.y);
    const at = {
      x: end.x + (here.x + there.x) * reach,
      y: end.y + (here.y + there.y) * reach,
    };
    return { stretch, next, at };
  });
  const starts = new Map(turns.map(({ next, at }) => [next, at]));
  return turns.map(({ stretch, at }) => [starts.get(stretch) ?? at, at]);
}

/** The corner of a square behind a slanted wall. */
const behind = (corner: Corner): Piece['corners'] => [
  SIDE_MIDDLE[corner],
  CORNER_AT[corner],
  SIDE_MIDDLE[turnedCorner(corner, 1)],
];

/**
 * The borders of `bought`, rooms of `view`'s floor, that touch a canvas of
 * `size`: the viewer's own wherever they are, anybody else's only where the
 * map has the room. Neighbours of one owner share one border, whatever wall
 * stands between them, and it goes along the walls that slant, as `aslantAt`
 * has them.
 */
export function bordersOf(
  bought: readonly Bought[],
  view: MapView,
  size: Sized,
  isCharted: (room: Cell) => boolean,
  aslantAt: AslantAt,
): Border[] {
  const { n, side } = view;
  const wide = Math.max(side, LEAST.own);
  // With those just off the canvas, whose neighbours on it share their borders.
  const near = bought.filter(
    (room) =>
      isShown(resized(squareOf(view, size, room), 5 * wide), size) &&
      (room.isOwn || isCharted(room)),
  );
  const isInView = ({ x, y }: Point): boolean =>
    isShown({ left: x - wide, top: y - wide, side: 2 * wide }, size);
  return [...Map.groupBy(near, ({ owner }) => owner).values()].flatMap(
    (rooms) => {
      const isOwn = rooms.some((room) => room.isOwn);
      const across = Math.max(
        side * BORDERED,
        isOwn ? LEAST.own : LEAST.theirs,
      );
      const theirs = new Set(rooms.map((room) => placeOf(room)));
      /** Whether the rooms beside `room` at `corner` are their owner's, in turn. */
      const besideAt = (room: Room, corner: Corner): boolean[] =>
        [corner, turnedCorner(corner, 1)].map((out) =>
          theirs.has(placeOf(stepped(room, STEPS[out]))),
        );
      const pieceOf = (of: Cell, corners: Piece['corners']): Piece => ({
        of,
        at: squareOf(view, size, of),
        corners,
      });
      const pieces: Piece[] = [];
      const lone: Piece[] = [];
      for (const room of rooms) {
        const here = { n, ...pick(room, 'x', 'y') };
        const { less, more } = aslantAt(room);
        // What is walled in between rooms of one owner is no edge of theirs.
        const lost = less.filter(
          ({ corner, isSealed }) =>
            !isSealed || besideAt(here, corner).includes(false),
        );
        const corners = CORNERS.flatMap((corner) => [
          SIDE_MIDDLE[corner],
          ...(lost.some((cut) => cut.corner === corner)
            ? []
            : [CORNER_AT[corner]]),
        ]);
        pieces.push(pieceOf(here, corners));
        for (const { corner, east, south } of more) {
          const of = { n, x: here.x + BigInt(east), y: here.y + BigInt(south) };
          const isLone =
            !theirs.has(placeOf(of)) && !besideAt(of, corner).includes(true);
          (isLone ? lone : pieces).push(pieceOf(of, behind(corner)));
        }
      }
      const inset = (side - across) / 2;
      return [
        ...outlineWithin(pieces, inset),
        ...outlineWithin(lone, Math.min(inset, side * LONE_OFF)),
      ]
        .filter((stroke) => stroke.some((end) => isInView(end)))
        .map((stroke) => ({ isOwn, width: Math.max(1.5, across / 7), stroke }));
    },
  );
}
