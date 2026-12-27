import type { Sized } from '@/kernel/shared/typings';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { roomsAcross } from '@/cube/shared/lib/room-shape';
import {
  type Cell,
  type DoorWall,
  type GroundPose,
  isPortal,
  type Room,
  type Shut,
  shutOf,
  type WithLots,
} from '@/cube/entities/world';

import { fitted, type Palette, paletteOf } from '../../canvas';
import {
  type Atlas,
  floorPlan,
  isShown,
  type Known,
  type MapView,
  placeOf,
  resized,
  squareOf,
} from '../../chart';
import type { Players } from '../../sight';
import { type Border, bordersOf } from '../model/borders';
import { type Bought, boughtFrom } from '../model/bought';
import { fadesIn, litIn, roomsOf, TROD, type Trod } from '../model/lit';

/** The colour a room takes, by whether it was stood in. */
const ROOM_COLOURS = {
  seen: ({ seen }) => seen,
  walked: ({ floor }) => floor,
} satisfies Record<Trod, (palette: Palette) => string>;

const shuts = new WeakMap<DoorWall, Shut | null>();

/** Whether the maze's walls about a room are laid, a frame being too short to lay them in. It has them laid if not. */
export type Laying = { isLaid: (room: Room) => boolean };

/** What `wall` shows, worked out once while the map holds it; undefined until it is laid. */
function shutAt(
  wall: DoorWall,
  isLaid: Laying['isLaid'],
): Shut | null | undefined {
  if (shuts.has(wall)) return shuts.get(wall);
  if (!isLaid(wall)) return undefined;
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
 * `known` holds drawn over it, the borders of those `bought`, then nearby
 * players and the eye on top, where there are any to show. Whether that was all
 * it holds, a wall not laid yet being left out.
 */
function paint(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  known: Known,
  bought: readonly Bought[],
  players: Players | null,
  palette: Palette,
  isLaid: Laying['isLaid'],
): boolean {
  context.clearRect(0, 0, size.width, size.height);
  const draw = view.side < DOTS_BELOW ? dots : plan;
  const isWhole = draw(context, size, view, known, palette, isLaid);
  // Under it all, so that light going out leaves the fog as it is anywhere else.
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = palette.fog;
  context.fillRect(0, 0, size.width, size.height);
  context.globalCompositeOperation = 'source-over';
  const isCharted = (room: Cell) => known.rooms.has(placeOf(room));
  borders(context, bordersOf(bought, view, size, isCharted), palette);
  if (players === null) return isWhole;
  const { pose, walkers, sees } = players;
  for (const walker of walkers?.(view.n) ?? []) {
    if (sees(walker)) mark(context, size, view, walker, palette.walker);
  }
  if (pose.n === view.n) mark(context, size, view, pose, palette.me);
  return isWhole;
}

/**
 * The rooms of `known` as dots of at least a pixel and its portals as bigger
 * ones, with no wall drawn, inside the outline of floor `view.n`. Whether every
 * portal could be told.
 */
function dots(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  known: Known,
  palette: Palette,
  isLaid: Laying['isLaid'],
): boolean {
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
    const { left, top } = resized(squareOf(view, size, room), pixels);
    context.fillRect(Math.floor(left), Math.floor(top), pixels, pixels);
  };
  for (const trod of TROD) {
    context.fillStyle = ROOM_COLOURS[trod](palette);
    for (const room of roomsOf(known, trod)) dot(room, Math.ceil(view.side));
  }
  context.fillStyle = palette.portal;
  let isWhole = true;
  for (const key of known.portals) {
    const wall = known.walls.get(key);
    if (wall === undefined) continue;
    if (!isLaid(wall)) isWhole = false;
    else if (isPortal(wall)) dot(wall, PORTAL_DOT);
  }
  return isWhole;
}

/**
 * The rooms of `known`, each lit in its middle and on into those open to it, and
 * going dark towards every edge nobody has looked at. So a path shows by itself,
 * in whatever maze it was walked, until a wall is met across it. Nothing may be drawn yet, for what goes dark
 * is cut out of the canvas.
 */
function light(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  known: Known,
  palette: Palette,
  isLaid: Laying['isLaid'],
): void {
  const isSolid = (wall: DoorWall) => shutAt(wall, isLaid) === 'wall';
  const fades = [...fadesIn(known, view, size, isSolid)];
  for (const trod of TROD) {
    // One shape, or the edges of a room and of the way out of it would show.
    context.beginPath();
    for (const { left, top, width, height } of [
      ...litIn(known, trod, view, size, isSolid),
      ...fades.filter((fade) => fade.trod === trod).map(({ lit }) => lit),
    ])
      context.rect(left, top, width, height);
    context.fillStyle = ROOM_COLOURS[trod](palette);
    context.fill();
  }
  context.globalCompositeOperation = 'destination-out';
  for (const { fading, line } of fades) {
    const dark = context.createLinearGradient(...line);
    dark.addColorStop(0, 'transparent');
    dark.addColorStop(1, 'black');
    context.fillStyle = dark;
    context.fillRect(fading.left, fading.top, fading.width, fading.height);
  }
  context.globalCompositeOperation = 'source-over';
}

/**
 * The rooms of `known`, lit as far as the player knows them, and the walls and
 * doors met along them. Whether every wall in view was laid.
 */
function plan(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  known: Known,
  palette: Palette,
  isLaid: Laying['isLaid'],
): boolean {
  light(context, size, view, known, palette, isLaid);
  context.lineWidth = Math.max(1, view.side / 10);
  context.lineCap = 'square';
  let isWhole = true;
  for (const [key, wall] of known.walls) {
    const square = squareOf(view, size, wall);
    if (!isShown(square, size)) continue;
    const kind = shutAt(wall, isLaid);
    if (kind === undefined) isWhole = false;
    else if (kind !== null) {
      side(
        context,
        square.left,
        square.top,
        view.side,
        wall.isEast,
        doorwayOf(key, wall, kind, known),
        palette,
      );
    }
  }
  return isWhole;
}

/**
 * What is known of `wall`, which the maze says is `kind`. A map outlives the
 * maze it was seen in, so what the player found there is told only while the
 * maze still has it.
 */
function doorwayOf(
  key: string,
  wall: DoorWall,
  kind: Shut,
  { opened, portals }: Known,
): Charted {
  if (kind === 'wall') return kind;
  if (portals.has(key) && isPortal(wall)) return 'portal';
  return opened.has(key) ? 'opened' : kind;
}

/** `lines` drawn, the player's own over anybody else's. */
function borders(
  context: CanvasRenderingContext2D,
  lines: readonly Border[],
  { own, theirs }: Palette,
): void {
  context.lineCap = 'square';
  for (const isTurnOfOwn of [false, true]) {
    context.strokeStyle = isTurnOfOwn ? own : theirs;
    for (const { isOwn, width, stroke } of lines) {
      if (isOwn !== isTurnOfOwn) continue;
      const [from, to] = stroke;
      context.lineWidth = width;
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.stroke();
    }
  }
}

/** A dot where a player stands and a tick the way they look. */
function mark(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  { x, y, u, v, yaw }: GroundPose,
  colour: string,
): void {
  const { left, top, side: room } = squareOf(view, size, { x, y });
  const cx = left + u * room;
  const cy = top + v * room;
  const radius = Math.max(3, room / 6);
  context.fillStyle = colour;
  context.beginPath();
  context.arc(cx, cy, radius, 0, 2 * Math.PI);
  context.fill();
  context.strokeStyle = colour;
  context.lineWidth = Math.max(1.5, radius / 2);
  context.beginPath();
  context.moveTo(cx, cy);
  context.lineTo(
    cx + Math.cos(yaw) * radius * 2.6,
    cy + Math.sin(yaw) * radius * 2.6,
  );
  context.stroke();
}

/**
 * Draws a view of the map `atlas` keeps on a canvas, with the rooms bought and,
 * where given, the players. Whether nothing is left to draw: the walls not laid
 * yet want drawing again.
 */
export function drawingOf(
  atlas: Atlas,
  lots: WithLots['lots'],
  isLaid: Laying['isLaid'],
): (
  canvas: HTMLCanvasElement | null,
  players: Players | null,
  view: MapView,
) => boolean {
  const boughtOn = boughtFrom(lots);
  const palettes = new WeakMap<HTMLCanvasElement, Palette>();
  return (canvas, players, view) => {
    const context = canvas?.getContext('2d');
    if (canvas === null || context === undefined || context === null)
      return true;
    const palette = palettes.get(canvas) ?? paletteOf(canvas);
    palettes.set(canvas, palette);
    const size = fitted(canvas);
    const known = atlas.floor(view.n);
    const bought = boughtOn(view.n);
    return paint(context, size, view, known, bought, players, palette, isLaid);
  };
}
