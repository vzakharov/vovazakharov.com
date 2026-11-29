import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import {
  type Charted,
  chartOf,
  maze,
  mazeDoored,
  planted,
  type Pose,
  type SideKind,
} from '@/cube/entities/world';

import { isShown, type Size, squareOf, type View } from '../model/view';

/** The map's colours, as the stylesheet names them. */
export type Palette = Record<'fog' | 'floor' | 'wall' | 'door' | 'me', string>;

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
    me: read('me'),
  };
}

const walls = mazeDoored(maze(planted.seed));
const charts = new Map<string, Charted>();

/** The room `x/y` of floor `n`, as its map shows it, worked out once. */
function chartAt(n: number, key: string): Charted | null {
  const cached = charts.get(`${String(n)}/${key}`);
  if (cached !== undefined) return cached;
  const [x, y] = key.split('/');
  if (x === undefined || y === undefined) return null;
  const charted = chartOf(walls, { n, x: BigInt(x), y: BigInt(y) });
  charts.set(`${String(n)}/${key}`, charted);
  return charted;
}

/** A side's two ends along a square, in the order of `STEPS`: east, south, west, north. */
const ENDS = [
  [1, 0, 1, 1],
  [0, 1, 1, 1],
  [0, 0, 0, 1],
  [0, 0, 1, 0],
] as const;

/** One side of a square at `(left, top)`, the doorway where the cube cuts it. */
function side(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  size: number,
  i: number,
  kind: SideKind,
  palette: Palette,
): void {
  const ends = ENDS[i];
  if (kind === 'open' || ends === undefined) return;
  const [u0, v0, u1, v1] = ends;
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
  stroke(from, to, palette.door);
}

/**
 * Floor `n` as `view` shows it on a canvas of `size`: the fog, the rooms of
 * `seen` drawn over it, and the eye at `me` where it is on that floor.
 */
export function paint(
  context: CanvasRenderingContext2D,
  size: Size,
  view: View,
  n: number,
  seen: ReadonlySet<string>,
  me: Pose | null,
  palette: Palette,
): void {
  context.fillStyle = palette.fog;
  context.clearRect(0, 0, size.width, size.height);
  context.fillRect(0, 0, size.width, size.height);
  const shown: Array<[Charted, number, number]> = [];
  for (const key of seen) {
    const charted = chartAt(n, key);
    if (charted === null) continue;
    const square = squareOf(view, size, charted.room);
    if (!isShown(square, size)) continue;
    shown.push([charted, square.left, square.top]);
  }
  context.fillStyle = palette.floor;
  for (const [, left, top] of shown) {
    context.fillRect(left, top, view.side, view.side);
  }
  context.lineWidth = Math.max(1, view.side / 10);
  context.lineCap = 'square';
  for (const [{ sides }, left, top] of shown) {
    for (const [i, kind] of sides.entries()) {
      side(context, left, top, view.side, i, kind, palette);
    }
  }
  if (me?.n === n) mark(context, size, view, me, palette);
}

/** The eye: a dot where it stands and a tick the way it looks. */
function mark(
  context: CanvasRenderingContext2D,
  size: Size,
  view: View,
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
