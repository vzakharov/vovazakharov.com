import type { Sized } from '@/kernel/shared/typings';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { roomsAcross } from '@/cube/shared/lib/room-shape';
import {
  type Cell,
  type DoorWall,
  type GroundPose,
  type Shut,
  shutOf,
} from '@/cube/entities/world';

import type { Players } from '../../sight';
import { isShown, type MapView, squareOf } from '../model/view';
import { floorPlan } from './floor-plan';
import type { Known } from './store';

/**
 * The map's colours, as the stylesheet names them: `floor` a room walked,
 * `seen` one only seen, `door` a door opened, `doorSeen` one only seen.
 */
export type Palette = Record<
  | 'fog'
  | 'floor'
  | 'seen'
  | 'wall'
  | 'door'
  | 'doorSeen'
  | 'portal'
  | 'me'
  | 'walker',
  string
>;

/** `element`'s palette, read off its `--atlas-<name>` properties. */
export function paletteOf(element: Element): Palette {
  const style = getComputedStyle(element);
  const read = (name: string) =>
    style.getPropertyValue(`--atlas-${name}`).trim();
  return {
    fog: read('fog'),
    floor: read('floor'),
    seen: read('seen'),
    wall: read('wall'),
    door: read('door'),
    doorSeen: read('door-seen'),
    portal: read('portal'),
    me: read('me'),
    walker: read('walker'),
  };
}

/** Each room of `known` with the colour it takes, the rooms walked last. */
function* roomsOf(
  { rooms, walked }: Known,
  palette: Palette,
): Generator<[Cell, string]> {
  for (const [key, room] of rooms) {
    if (!walked.has(key)) yield [room, palette.seen];
  }
  for (const key of walked) {
    const room = rooms.get(key);
    if (room !== undefined) yield [room, palette.floor];
  }
}

const shuts = new WeakMap<DoorWall, Shut | null>();

/** What `wall` shows, worked out once while the map holds it. */
function shutAt(wall: DoorWall): Shut | null {
  if (shuts.has(wall)) return shuts.get(wall) ?? null;
  const shut = shutOf(floorPlan, wall);
  shuts.set(wall, shut);
  return shut;
}

/** What the map knows of a wall: the maze's kind, or that its door was opened or found a portal. */
type Charted = Shut | 'opened' | 'portal';

/** The colour a doorway takes, by what is known of its door. */
const DOORWAY_COLOURS: Record<
  Exclude<Charted, 'wall'>,
  (palette: Palette) => string
> = {
  door: ({ doorSeen }) => doorSeen,
  opened: ({ door }) => door,
  portal: ({ portal }) => portal,
};

/** A wall's two ends along the square of the room west or north of it. */
const EAST_ENDS = [1, 0, 1, 1] as const;
const SOUTH_ENDS = [0, 1, 1, 1] as const;

/**
 * A wall along the square at `(left, top)`, the doorway where the cube cuts
 * it: a door only seen, one opened, or a portal found by opening it.
 */
function side(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  size: number,
  isEast: boolean,
  kind: Charted,
  palette: Palette,
): void {
  const [u0, v0, u1, v1] = isEast ? EAST_ENDS : SOUTH_ENDS;
  const point = (t: number): [number, number] => [
    left + (u0 + (u1 - u0) * t) * size,
    top + (v0 + (v1 - v0) * t) * size,
  ];
  const stroke = (from: number, to: number, colour: string) => {
    context.strokeStyle = colour;
    context.beginPath();
    context.moveTo(...point(from));
    context.lineTo(...point(to));
    context.stroke();
  };
  if (kind === 'wall') {
    stroke(0, 1, palette.wall);
    return;
  }
  const { from, to } = DOORWAY_CUT;
  stroke(0, from, palette.wall);
  stroke(to, 1, palette.wall);
  stroke(from, to, DOORWAY_COLOURS[kind](palette));
}

/** The pixels a room's side takes below which rooms are drawn as dots. */
const DOTS_BELOW = 3;
/** A found portal's dot, in pixels a side. */
const PORTAL_DOT = 3;

/**
 * The floor `view` shows, on a canvas of `size`: the fog, the rooms and walls
 * `known` holds drawn over it, then nearby players and the eye on top.
 */
export function paint(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  known: Known,
  { pose, walkers, sees }: Players,
  palette: Palette,
): void {
  context.fillStyle = palette.fog;
  context.clearRect(0, 0, size.width, size.height);
  context.fillRect(0, 0, size.width, size.height);
  if (view.side < DOTS_BELOW) {
    dots(context, size, view, known, palette);
  } else {
    plan(context, size, view, known, palette);
  }
  for (const walker of walkers?.(view.n) ?? []) {
    if (sees(walker)) mark(context, size, view, walker, palette, 'walker');
  }
  if (pose.n === view.n) mark(context, size, view, pose, palette, 'me');
}

/**
 * The rooms of `known` as dots of at least a pixel and its portals as bigger
 * ones, with no wall drawn, inside the outline of floor `view.n`.
 */
function dots(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  known: Known,
  palette: Palette,
): void {
  const across = roomsAcross(view.n);
  const floor = squareOf(view, size, { x: 0n, y: 0n });
  context.strokeStyle = palette.seen;
  context.lineWidth = 1;
  context.strokeRect(
    floor.left,
    floor.top,
    Number(across) * view.side,
    Number(across) * view.side,
  );
  // Whole pixels, so neighbouring rooms meet with no seam between them.
  const dot = (room: Cell, pixels: number) => {
    const { left, top } = squareOf(view, size, room);
    const half = (pixels - view.side) / 2;
    context.fillRect(
      Math.floor(left - half),
      Math.floor(top - half),
      pixels,
      pixels,
    );
  };
  for (const [room, colour] of roomsOf(known, palette)) {
    context.fillStyle = colour;
    dot(room, Math.ceil(view.side));
  }
  context.fillStyle = palette.portal;
  for (const key of known.portals) {
    const wall = known.walls.get(key);
    if (wall !== undefined) dot(wall, PORTAL_DOT);
  }
}

/** The rooms of `known` as squares, and the walls and doors it met along them. */
function plan(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  known: Known,
  palette: Palette,
): void {
  for (const [room, colour] of roomsOf(known, palette)) {
    const square = squareOf(view, size, room);
    if (isShown(square, size)) {
      context.fillStyle = colour;
      context.fillRect(square.left, square.top, view.side, view.side);
    }
  }
  context.lineWidth = Math.max(1, view.side / 10);
  context.lineCap = 'square';
  for (const [key, wall] of known.walls) {
    const square = squareOf(view, size, wall);
    const kind = shutAt(wall);
    if (kind !== null && isShown(square, size)) {
      side(
        context,
        square.left,
        square.top,
        view.side,
        wall.isEast,
        doorwayOf(key, kind, known),
        palette,
      );
    }
  }
}

/** What is known of the wall `key`, which the maze says is `kind`. */
function doorwayOf(
  key: string,
  kind: Shut,
  { opened, portals }: Known,
): Charted {
  if (portals.has(key)) return 'portal';
  return opened.has(key) ? 'opened' : kind;
}

/** A dot where a player stands and a tick the way they look. */
function mark(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  { x, y, u, v, yaw }: GroundPose,
  palette: Palette,
  who: 'walker' | 'me',
): void {
  const { left, top, side: room } = squareOf(view, size, { x, y });
  const cx = left + u * room;
  const cy = top + v * room;
  const radius = Math.max(3, room / 6);
  // Leave a ring around the eye when two players stand at the same spot.
  const edge = who === 'walker' ? 1.5 : 0;
  context.fillStyle = palette[who];
  context.beginPath();
  context.arc(cx, cy, radius + edge, 0, 2 * Math.PI);
  if (who === 'walker') {
    context.strokeStyle = palette.wall;
    context.lineWidth = 2;
    context.stroke();
  }
  context.fill();
  context.strokeStyle = palette[who];
  context.lineWidth = Math.max(1.5, radius / 2);
  context.beginPath();
  context.moveTo(cx, cy);
  context.lineTo(
    cx + Math.cos(yaw) * radius * 2.6,
    cy + Math.sin(yaw) * radius * 2.6,
  );
  context.stroke();
}
