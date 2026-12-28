import type { Sized } from '@/kernel/shared/typings';

import { roomsAcross } from '@/cube/shared/lib/room-shape';
import type { WithDeeds } from '@/cube/entities/ledger';
import {
  type Cell,
  type DoorWall,
  type GroundPose,
  isPortal,
  planted,
  shutOf,
  type WithLots,
} from '@/cube/entities/world';

import { fitted, type Palette, paletteOf } from '../../canvas';
import {
  type Atlas,
  floorPlan,
  type Known,
  type Laying,
  type MapView,
  placeOf,
  resized,
  squareOf,
} from '../../chart';
import type { Players } from '../../sight';
import { type Border, bordersOf } from '../model/borders';
import { type Bought, boughtFrom } from '../model/bought';
import { endsFrom } from '../model/ends';
import { fadesIn } from '../model/fades';
import { type Box, DOORWAY_DRAWN, litIn } from '../model/lit';
import { doneFrom, type Holding, type Marked, marksOf } from '../model/marks';
import {
  type Drawn,
  isLeftTo,
  roomsOf,
  type Shown,
  shownAs,
  shownIn,
  type Stands,
  type StandsAt,
  TROD,
  type Trod,
} from '../model/shown';
import { glyphs } from './glyphs';

/** The colour a room takes, by whether it was stood in. */
const ROOM_COLOURS = {
  seen: ({ seen }) => seen,
  walked: ({ floor }) => floor,
} satisfies Record<Trod, (palette: Palette) => string>;

const standing = new WeakMap<DoorWall, Stands>();

/** What the planted maze has at `wall`, worked out once while the map holds it; undefined until it is laid. */
function plantedAt(
  wall: DoorWall,
  isLaid: Laying['isLaid'],
): Stands | undefined {
  const known = standing.get(wall);
  if (known !== undefined || !isLaid(wall)) return known;
  const shut = shutOf(floorPlan, wall) ?? 'nothing';
  const stands = shut === 'door' && isPortal(wall) ? 'portal' : shut;
  standing.set(wall, stands);
  return stands;
}

/** The colour a doorway takes, by what is known of its door. */
const DOORWAY_COLOURS: Record<
  Exclude<Drawn, 'wall'>,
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
 * A wall along the square at `(left, top)`, its doorway where `DOORWAY_DRAWN`
 * has it: a door only seen, one opened, or a portal found by opening it.
 */
function side(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  size: number,
  isEast: boolean,
  kind: Drawn,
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
  // Past the corner by half its width, to fill it with the wall it meets there.
  const past = context.lineWidth / 2 / size;
  if (kind === 'wall') {
    stroke(-past, 1 + past, palette.wall);
    return;
  }
  const { from, to } = DOORWAY_DRAWN;
  stroke(-past, from, palette.wall);
  stroke(to, 1 + past, palette.wall);
  stroke(from, to, DOORWAY_COLOURS[kind](palette));
}

/** The pixels a room's side takes below which rooms are drawn as dots. */
const DOTS_BELOW = 3;
/** A found portal's dot, in pixels a side. */
const PORTAL_DOT = 3;

/**
 * The floor `view` shows, on a canvas of `size`: the fog, the rooms `known` holds
 * drawn over it and what the maze has at their sides, the borders of those
 * `bought`, the `marks`, then nearby players and the eye on top, where there are
 * any to show.
 */
function paint(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  known: Known,
  bought: readonly Bought[],
  marks: readonly Marked[],
  players: Players | null,
  palette: Palette,
  standsAt: StandsAt,
): void {
  context.clearRect(0, 0, size.width, size.height);
  const isDots = view.side < DOTS_BELOW;
  if (isDots) dots(context, size, view, known, palette, standsAt);
  else plan(context, shownIn(known, view, size, standsAt), view.side, palette);
  // Under it all, so that light going out leaves the fog as it is anywhere else.
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = palette.fog;
  context.fillRect(0, 0, size.width, size.height);
  context.globalCompositeOperation = 'source-over';
  const isCharted = (room: Cell): boolean => {
    const key = placeOf(room);
    if (isDots) return known.rooms.has(key);
    return shownAs(view.n, known, key, standsAt) !== null;
  };
  borders(context, bordersOf(bought, view, size, isCharted), palette);
  glyphs(context, marks, palette);
  if (players === null) return;
  const { pose, walkers, sees } = players;
  for (const walker of walkers?.(view.n) ?? []) {
    if (sees(walker)) mark(context, size, view, walker, palette.walker);
  }
  if (pose.n === view.n) mark(context, size, view, pose, palette.me);
}

/**
 * The rooms of `known` as dots of at least a pixel and its portals as bigger
 * ones, inside the outline of floor `view.n`. Every room is there, joined to the
 * rest or not, for with no wall drawn a loose one looks like any other.
 */
function dots(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  known: Known,
  palette: Palette,
  standsAt: StandsAt,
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
    const { left, top } = resized(squareOf(view, size, room), pixels);
    context.fillRect(Math.floor(left), Math.floor(top), pixels, pixels);
  };
  for (const trod of TROD) {
    context.fillStyle = ROOM_COLOURS[trod](palette);
    for (const room of roomsOf(known, trod)) dot(room, Math.ceil(view.side));
  }
  context.fillStyle = palette.portal;
  for (const key of known.opened) {
    const door = known.sides.get(key);
    if (door === undefined) continue;
    const stands = standsAt(door);
    // Asking has it laid. The rest wait their turn, or a whole floor of them
    // would be laid before what is ahead of whoever walks on.
    if (stands === undefined) return;
    if (stands === 'portal') dot(door, PORTAL_DOT);
  }
}

/** `box` with its edges on whole pixels of the screen, so that of two cut side by side neither leaves a seam. */
function crisp(
  context: CanvasRenderingContext2D,
  { left, top, width, height }: Box,
): Box {
  const { a: scale } = context.getTransform();
  const whole = (at: number) => Math.round(at * scale) / scale;
  const [x, y] = [whole(left), whole(top)];
  return {
    left: x,
    top: y,
    width: whole(left + width) - x,
    height: whole(top + height) - y,
  };
}

/**
 * The rooms `shown`, each lit in its middle and on into those open to it, and
 * going dark towards every edge nobody has looked at. Nothing may be drawn yet,
 * for what goes dark is cut out of the canvas.
 */
function light(
  context: CanvasRenderingContext2D,
  shown: readonly Shown[],
  palette: Palette,
): void {
  const fades = [...fadesIn(shown)];
  for (const trod of TROD) {
    // One shape, or the edges of a room and of the way out of it would show.
    context.beginPath();
    for (const { left, top, width, height } of [
      ...litIn(shown, trod),
      ...fades.flatMap(({ lit }) => lit).filter((one) => one.trod === trod),
    ])
      context.rect(left, top, width, height);
    context.fillStyle = ROOM_COLOURS[trod](palette);
    context.fill();
  }
  context.globalCompositeOperation = 'destination-out';
  for (const { whole, gone, isRound, ...box } of fades.flatMap(
    ({ dimmed }) => dimmed,
  )) {
    const radius = Math.hypot(gone.x - whole.x, gone.y - whole.y);
    const dark = isRound
      ? context.createRadialGradient(gone.x, gone.y, radius, gone.x, gone.y, 0)
      : context.createLinearGradient(whole.x, whole.y, gone.x, gone.y);
    dark.addColorStop(0, 'transparent');
    dark.addColorStop(1, 'black');
    context.fillStyle = dark;
    const { left, top, width, height } = crisp(context, box);
    context.fillRect(left, top, width, height);
  }
  context.globalCompositeOperation = 'source-over';
}

/** The rooms `shown`, `across` pixels a side, lit as far as the player knows them, and what stands at their sides. */
function plan(
  context: CanvasRenderingContext2D,
  shown: readonly Shown[],
  across: number,
  palette: Palette,
): void {
  light(context, shown, palette);
  context.lineWidth = Math.max(1, across / 10);
  context.lineCap = 'butt';
  for (const { at, ways } of shown) {
    for (const way of ways) {
      const { step, drawn } = way;
      if (drawn === null || isLeftTo(way)) continue;
      const [dx, dy] = step;
      const left = dx < 0 ? at.left - across : at.left;
      const top = dy < 0 ? at.top - across : at.top;
      side(context, left, top, across, dx !== 0, drawn, palette);
    }
  }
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

const endsOn = endsFrom(planted);

/** What a drawing of the map asks of the page, besides what the player has seen. */
export type Told = WithLots & WithDeeds & Laying & Holding;

/**
 * Draws a view of the map `atlas` keeps on a canvas, with the rooms bought, the
 * floor's ends, what the player has left in rooms and, where given, the players.
 * Whether nothing is left to draw: what waits for the maze to be laid, and the
 * ends and machines still looked for, want drawing again.
 */
export function drawingOf(
  atlas: Atlas,
  { lots, deeds, isLaid, isHeld }: Told,
): (
  canvas: HTMLCanvasElement | null,
  players: Players | null,
  view: MapView,
) => boolean {
  const boughtOn = boughtFrom(lots);
  const doneOn = doneFrom({ deeds, isHeld });
  const palettes = new WeakMap<HTMLCanvasElement, Palette>();
  return (canvas, players, view) => {
    const context = canvas?.getContext('2d');
    if (canvas === null || context === undefined || context === null)
      return true;
    const palette = palettes.get(canvas) ?? paletteOf(canvas);
    palettes.set(canvas, palette);
    const size = fitted(canvas);
    const unlaid = new Set<DoorWall>();
    const standsAt = (wall: DoorWall): Stands | undefined => {
      const stands = plantedAt(wall, isLaid);
      if (stands === undefined) unlaid.add(wall);
      return stands;
    };
    const known = atlas.floor(view.n);
    const bought = boughtOn(view.n);
    const ends = endsOn(view.n, known);
    const left = doneOn(view.n);
    paint(
      context,
      size,
      view,
      known,
      bought,
      marksOf(left.done, ends, view, size),
      players,
      palette,
      standsAt,
    );
    return unlaid.size === 0 && ends.isWhole && left.isWhole;
  };
}
