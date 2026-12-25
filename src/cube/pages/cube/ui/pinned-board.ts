import { type Drawing, JOTTED_ON } from '@/cube/shared/backend-protocol';
import { cssRgb, hsl } from '@/cube/shared/lib/colour';
import {
  type Altered,
  boardFacets,
  type Facet,
  type InRoomOf,
  placed,
  type Pose,
  roomKey,
  WALL_HALF,
} from '@/cube/entities/world';
import type { PinSpot } from '@/cube/features/decor';
import { SHEET_SIDES } from '@/cube/features/happenings';

import type { DrawingOf } from '../lib/drawings';
import { drawInk } from '../lib/ink';
import type { Scenery } from '../lib/mesh';
import { drawSheet } from '../lib/sheet-paper';
import type { Boards, HungBoards } from './board-textures';

const NONE_PINNED: HungBoards = { key: '', boards: [] };

/**
 * The texture's width in pixels: about what the sheet takes up of a large
 * screen at arm's length.
 */
const WIDTH = 420;
const HEIGHT = (WIDTH * JOTTED_ON.tall) / JOTTED_ON.wide;
/** The smallest the sheet is drawn anew, which is as it is seen from across the restroom. */
const DRAWN_TO = 4;

/** The drawing pin: how far from the sheet's top its middle is, and its radius, in the sheet's widths. */
const TACK = { down: 0.055, radius: 0.026 };
const BRASS = {
  light: cssRgb(hsl(44, 0.75, 0.78)),
  dark: cssRgb(hsl(36, 0.65, 0.36)),
  under: 'rgb(0 0 0 / 28%)',
};

/** `drawing` on the sheet hung in the restroom of key `room`, a pin through it, as a canvas to upload to a `level` of its texture. */
function drawPinned(
  room: string,
  drawing: Drawing,
  level: number,
): OffscreenCanvas {
  const width = WIDTH >> level;
  const canvas = new OffscreenCanvas(width, HEIGHT >> level);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas to pin a drawing on');
  drawSheet(context, canvas, room);
  drawInk(context, drawing, canvas);
  const [x, y] = [width / 2, width * TACK.down];
  const radius = width * TACK.radius;
  const dab = (dx: number, dy: number, size: number, fill: string): void => {
    context.fillStyle = fill;
    context.beginPath();
    context.arc(x + dx * radius, y + dy * radius, size * radius, 0, 7);
    context.fill();
  };
  dab(0.25, 0.45, 1.1, BRASS.under);
  dab(0, 0, 1, BRASS.dark);
  dab(-0.12, -0.14, 0.78, BRASS.light);
  return canvas;
}

/**
 * The drawings the world has hung in `rooms`, each at its room's spot of
 * `pins`, as the eye at `pose` sees them, packed by `paper`: one the page has
 * not got yet hangs once it has.
 */
export function pinnedAt(
  pose: Pose,
  rooms: readonly InRoomOf[],
  pins: ReadonlyMap<string, PinSpot>,
  paper: (facets: readonly Facet[]) => Scenery,
): (world: Altered, drawingOf: DrawingOf) => HungBoards {
  const [width, , height] = SHEET_SIDES;
  const hangers = rooms.flatMap(({ room }) => {
    const key = roomKey(room);
    const spot = pins.get(key);
    if (spot === undefined) return [];
    const { at, facing, hungAt } = spot;
    // The spot is on the face of what it hangs on, and a board stands off a wall's middle.
    const mount = {
      at: { u: at.u - facing.u * WALL_HALF, v: at.v - facing.v * WALL_HALF },
      facing,
      onPost: false,
    };
    const shape = { width, height, hungAt };
    const facets = boardFacets(mount, shape, room, placed(pose, room));
    return [{ room: key, scenery: paper(facets) }];
  });
  return ({ drawings }, drawingOf) => {
    const boards = hangers.flatMap(({ room, scenery }): Boards[] => {
      const pinned = drawings.get(room);
      const drawing = pinned === undefined ? null : drawingOf(room, pinned);
      if (drawing === null) return [];
      const id = `drawing/${room}/${pinned}`;
      const image = (level: number) => drawPinned(room, drawing, level);
      return [{ id, image, drawnTo: DRAWN_TO, scenery }];
    });
    return boards.length === 0
      ? NONE_PINNED
      : { key: boards.map(({ id }) => id).join(' '), boards };
  };
}
