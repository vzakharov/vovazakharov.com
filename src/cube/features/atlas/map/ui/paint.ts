import type { Sized } from '@/kernel/shared/typings';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import {
  type DoorWall,
  type Pose,
  type Shut,
  shutOf,
} from '@/cube/entities/world';

import { isShown, type MapView, squareOf } from '../model/view';
import { floorPlan } from './floor-plan';
import type { Known } from './store';

/** The map's colours, as the stylesheet names them. */
export type Palette = Record<
  'fog' | 'floor' | 'wall' | 'door' | 'portal' | 'me',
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
    wall: read('wall'),
    door: read('door'),
    portal: read('portal'),
    me: read('me'),
  };
}

const shuts = new WeakMap<DoorWall, Shut | null>();

/** What `wall` shows, worked out once while the map holds it. */
function shutAt(wall: DoorWall): Shut | null {
  if (shuts.has(wall)) return shuts.get(wall) ?? null;
  const shut = shutOf(floorPlan, wall);
  shuts.set(wall, shut);
  return shut;
}

/** A wall's two ends along the square of the room west or north of it. */
const EAST_ENDS = [1, 0, 1, 1] as const;
const SOUTH_ENDS = [0, 1, 1, 1] as const;

/**
 * A wall along the square at `(left, top)`, the doorway where the cube cuts
 * it, in the portal's colour once one is found there.
 */
function side(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  size: number,
  isEast: boolean,
  kind: Shut | 'portal',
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
  stroke(from, to, kind === 'portal' ? palette.portal : palette.door);
}

/**
 * Floor `n` as `view` shows it on a canvas of `size`: the fog, the rooms and
 * walls `known` holds drawn over it, and the eye at `me` where it is on that
 * floor.
 */
export function paint(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  n: number,
  known: Known,
  me: Pose | null,
  palette: Palette,
): void {
  context.fillStyle = palette.fog;
  context.clearRect(0, 0, size.width, size.height);
  context.fillRect(0, 0, size.width, size.height);
  context.fillStyle = palette.floor;
  for (const room of known.rooms.values()) {
    const square = squareOf(view, size, room);
    if (isShown(square, size)) {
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
        known.portals.has(key) ? 'portal' : kind,
        palette,
      );
    }
  }
  if (me?.n === n) mark(context, size, view, me, palette);
}

/** The eye: a dot where it stands and a tick the way it looks. */
function mark(
  context: CanvasRenderingContext2D,
  size: Sized,
  view: MapView,
  { x, y, u, v, yaw }: Pose,
  palette: Palette,
): void {
  const { left, top, side: room } = squareOf(view, size, { x, y });
  const cx = left + u * room;
  const cy = top + v * room;
  const radius = Math.max(3, room / 6);
  context.fillStyle = palette.me;
  context.strokeStyle = palette.me;
  context.beginPath();
  context.arc(cx, cy, radius, 0, 2 * Math.PI);
  context.fill();
  context.lineWidth = Math.max(1.5, radius / 2);
  context.beginPath();
  context.moveTo(cx, cy);
  context.lineTo(
    cx + Math.cos(yaw) * radius * 2.6,
    cy + Math.sin(yaw) * radius * 2.6,
  );
  context.stroke();
}
