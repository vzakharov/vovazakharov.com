/** Draws a round from above, the player always in the middle. */
import type { Sized } from '@/kernel/shared/typings';

import type { Point, Wide } from '@/scene/shared/lib/plane';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { HALF_LOOK } from '@/cube/shared/lib/body';

import {
  isInView,
  sightAlong,
  standsOpen,
} from '@/hide-and-seek/features/level';
import type { Revenant, Scene } from '@/hide-and-seek/widgets/round';

/** The page's colours by what they paint, read off its style sheet once. */
export function paintsOf(element: Element) {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(`--${name}`).trim();
  return {
    dim: read('dim'),
    near: read('near'),
    lit: read('lit'),
    wall: read('wall'),
    door: read('door'),
    portal: read('portal'),
    shut: read('shut'),
    own: read('own'),
    you: read('you'),
    comes: read('comes'),
    hides: read('hides'),
    char: read('char'),
    cream: read('cream'),
  };
}

type Paints = ReturnType<typeof paintsOf>;

/** Whether those out of sight are drawn too, and where they are going. */
export type ShowingAll = { showsAll: boolean };

/** What a drawing is made with. `across` rooms fit the shorter side. */
export type View = Sized &
  Wide &
  ShowingAll & {
    context: CanvasRenderingContext2D;
    paints: Paints;
  };

/** Fits `map` to where it is laid out, and `view` to it. */
export function fitted(map: HTMLCanvasElement, view: View): void {
  const { width, height } = map.getBoundingClientRect();
  const dense = Math.min(2, devicePixelRatio);
  map.width = Math.round(width * dense);
  map.height = Math.round(height * dense);
  view.context.setTransform(dense, 0, 0, dense, 0, 0);
  view.width = width;
  view.height = height;
}

/** How many times its true size a body is drawn, so it can be made out. */
const BODY = 2.1;
/** Half a body across the shoulders, in room sides. */
const SHOULDERS = 0.06 * BODY;
/** Rays a look is drawn with. */
const RAYS = 480;

const circle = (
  context: CanvasRenderingContext2D,
  { x, y }: Point,
  radius: number,
): void => {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
};

/** A disc of `paint` behind a body, to tell it by. */
function disc(context: CanvasRenderingContext2D, paint: string): void {
  context.fillStyle = paint;
  circle(context, { x: 0, y: 0 }, SHOULDERS * 1.5);
  context.fill();
}

/** A body from above at the origin, facing east: shoulders, both arms ahead of it by `reach`, and a head. */
function body(
  context: CanvasRenderingContext2D,
  clothes: string,
  skin: string,
  reach: number,
): void {
  const s = SHOULDERS;
  context.fillStyle = clothes;
  for (const side of [-1, 1]) {
    context.save();
    context.translate(0, side * s * 0.82);
    context.rotate(-side * 0.2);
    context.beginPath();
    context.roundRect(-s * 0.2, -s * 0.2, s * (0.4 + reach), s * 0.4, s * 0.2);
    context.fill();
    context.restore();
  }
  context.beginPath();
  context.ellipse(0, 0, s * 0.5, s, 0, 0, 2 * Math.PI);
  context.fill();
  context.fillStyle = skin;
  circle(context, { x: s * 0.12, y: 0 }, s * 0.48);
  context.fill();
}

function drawRevenant(
  { context, paints }: View,
  { x, y, yaw, state, hides }: Revenant,
  isInSight: boolean,
): void {
  const s = SHOULDERS;
  context.save();
  context.translate(x, y);
  context.globalAlpha = isInSight ? 1 : 0.8;
  if (state !== 'homing') disc(context, hides ? paints.hides : paints.comes);
  context.rotate(yaw);
  body(context, paints.char, paints.cream, state === 'lunging' ? 1.7 : 0.7);
  // The char comes down over the back of its head.
  context.fillStyle = paints.char;
  context.beginPath();
  context.arc(s * 0.12, 0, s * 0.48, Math.PI / 2, 1.5 * Math.PI);
  context.fill();
  if (state === 'lunging') {
    context.fillStyle = paints.comes;
    for (const side of [-1, 1]) {
      circle(context, { x: s * 0.36, y: side * s * 0.18 }, s * 0.12);
      context.fill();
    }
  }
  context.restore();
}

/** The rest of the way of one on the move, dotted. */
function drawWay(
  { context, paints }: View,
  { x, y, way, hides }: Revenant,
): void {
  const last = way.at(-1);
  if (last === undefined) return;
  context.save();
  context.strokeStyle = hides ? paints.hides : paints.comes;
  context.lineWidth = 0.05;
  context.lineCap = 'round';
  context.setLineDash([0.001, 0.14]);
  context.beginPath();
  context.moveTo(x, y);
  for (const next of way) context.lineTo(next.x, next.y);
  context.stroke();
  context.restore();
}

/** Everything the player's eye sees from where it is, as one shape. */
function drawSight(
  { context, paints }: View,
  { level, player, ajar }: Scene,
): void {
  context.beginPath();
  context.moveTo(player.x, player.y);
  for (let ray = 0; ray <= RAYS; ray += 1) {
    const angle = player.yaw + HALF_LOOK * ((2 * ray) / RAYS - 1);
    const far = sightAlong(level, player, angle, ajar);
    context.lineTo(
      player.x + far * Math.cos(angle),
      player.y + far * Math.sin(angle),
    );
  }
  context.closePath();
  context.fillStyle = paints.lit;
  context.fill();
}

/** The walls from `least` to `most`, with their doors. */
function drawWalls(
  { context, paints }: View,
  { level, ajar, isShut }: Scene,
  least: Point,
  most: Point,
): void {
  const line = (from: Point, to: Point): void => {
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
  };
  const strokes = { wall: 0.08, door: 0.13, portal: 0.13, shut: 0.13 } as const;
  const paths = {
    wall: new Array<[Point, Point]>(),
    door: new Array<[Point, Point]>(),
    portal: new Array<[Point, Point]>(),
    shut: new Array<[Point, Point]>(),
  };
  for (let x = least.x - 1; x <= most.x; x += 1) {
    for (let y = least.y - 1; y <= most.y; y += 1) {
      for (const isEast of [true, false]) {
        if (
          !level.isIn(x, y) &&
          !level.isIn(x + Number(isEast), y + Number(!isEast))
        )
          continue;
        const is = level.between(x, y, isEast);
        if (is === 'open') continue;
        const at = (along: number, out = 0): Point =>
          isEast
            ? { x: x + 1 + out, y: y + along }
            : { x: x + along, y: y + 1 + out };
        if (is === 'wall') {
          paths.wall.push([at(0), at(1)]);
          continue;
        }
        const { from, to } = DOORWAY_CUT;
        paths.wall.push([at(0), at(from)], [at(to), at(1)]);
        const wall = level.wallAt(x, y, isEast);
        const isOpen = standsOpen(ajar, wall);
        paths[is === 'portal' && isShut(wall) ? 'shut' : is].push([
          at(from),
          isOpen ? at(from, to - from) : at(to),
        ]);
      }
    }
  }
  for (const is of ['wall', 'door', 'portal', 'shut'] as const) {
    context.lineCap = is === 'wall' ? 'round' : 'butt';
    context.strokeStyle = paints[is];
    context.lineWidth = strokes[is];
    context.beginPath();
    for (const [from, to] of paths[is]) line(from, to);
    context.stroke();
  }
}

/** Draws `scene`; which revenants the player sees. */
export function drawn(view: View, scene: Scene): Revenant[] {
  const { context, width, height, across, showsAll, paints } = view;
  const { level, player, home, revenants, ajar, seen, burns } = scene;
  const side = Math.min(width, height) / across;
  const [wide, high] = [width / side / 2 + 1, height / side / 2 + 1];
  const least = {
    x: Math.floor(player.x - wide),
    y: Math.floor(player.y - high),
  };
  const most = { x: Math.ceil(player.x + wide), y: Math.ceil(player.y + high) };

  context.save();
  context.clearRect(0, 0, width, height);
  context.translate(width / 2, height / 2);
  context.scale(side, side);
  context.translate(-player.x, -player.y);

  context.fillStyle = paints.dim;
  for (let x = least.x; x <= most.x; x += 1)
    for (let y = least.y; y <= most.y; y += 1)
      if (level.isIn(x, y)) context.fillRect(x, y, 1.01, 1.01);
  context.fillStyle = paints.near;
  for (const room of seen) {
    const { x, y } = level.spotOf(room, 0, 0);
    context.fillRect(x, y, 1.01, 1.01);
  }
  drawSight(view, scene);

  if (home !== null) {
    context.strokeStyle = paints.own;
    context.lineWidth = 0.05;
    context.strokeRect(home.x + 0.1, home.y + 0.1, 0.8, 0.8);
  }
  drawWalls(view, scene, least, most);

  const inSight = revenants.filter((revenant) =>
    isInView(level, player, revenant, ajar),
  );
  if (showsAll) for (const revenant of revenants) drawWay(view, revenant);
  for (const revenant of showsAll ? revenants : inSight)
    drawRevenant(view, revenant, inSight.includes(revenant));

  context.save();
  context.translate(player.x, player.y);
  disc(context, paints.you);
  context.rotate(player.yaw);
  body(context, paints.char, paints.cream, 0.5);
  context.restore();
  if (burns > 0) {
    context.fillStyle = paints.door;
    circle(
      context,
      {
        x: player.x + SHOULDERS * 1.3 * Math.cos(player.yaw + 0.5),
        y: player.y + SHOULDERS * 1.3 * Math.sin(player.yaw + 0.5),
      },
      0.05 + 0.012 * Math.sin(30 * burns),
    );
    context.fill();
  }
  context.restore();
  return inSight;
}
