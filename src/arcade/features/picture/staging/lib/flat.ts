import { isSolid } from '@/arcade/entities/game';

import {
  type Box,
  type Canvas,
  canvasOf,
  clamp,
  cycled,
  dot,
  fill,
  lay,
  type Span,
  type Spot,
} from '../../canvas';
import type { Member } from '../../cast';
import { INK, SLOT } from '../../colour';
import type { Celled, Kit } from '../../kit';
import { VARIANTS, WAYS } from '../../tiles';
import { type Actor, playerSpot, type Playing, type Shown } from './actors';
import { gleamOf, layGleam, writeOver } from './cues';
import { sparksOf } from './sparks';

/** A board laid flat on a canvas: where its first cell is, how large each is, and what may be drawn on. */
export type Flat = Celled & { origin: Spot };

/** The cells of the board that `flat` shows, as they are painted: those past an edge that goes round are the ones there. */
function eachCell(
  kit: Kit,
  { game }: Playing,
  { origin, cell, field }: Flat,
  visit: (column: number, row: number, at: Spot) => void,
): void {
  const { across, along } = kit.goes;
  const { wide, tall } = game;
  const from = Math.floor((field.x - origin.x) / cell.wide);
  const to = Math.ceil((field.x + field.wide - origin.x) / cell.wide);
  const top = Math.floor((field.y - origin.y) / cell.tall);
  const foot = Math.ceil((field.y + field.tall - origin.y) / cell.tall);
  for (let row = top; row < foot; row += 1) {
    if (!along && (row < 0 || row >= tall)) continue;
    for (let column = from; column < to; column += 1) {
      if (!across && (column < 0 || column >= wide)) continue;
      visit(cycled(column, wide), cycled(row, tall), {
        x: origin.x + column * cell.wide,
        y: origin.y + row * cell.tall,
      });
    }
  }
}

/** Which of the cells about a cell hold the same as it, in `NEIGHBOURS`'s bits. */
function besideOf(
  kit: Kit,
  { game, world }: Playing,
  column: number,
  row: number,
): number {
  const { across, along } = kit.goes;
  const { wide, tall } = game;
  const own = world.tiles[row * wide + column];
  let bits = 0;
  for (const [n, [dx, dy]] of WAYS.entries()) {
    const x = across ? cycled(column + dx, wide) : column + dx;
    const y = along ? cycled(row + dy, tall) : row + dy;
    if (x < 0 || y < 0 || x >= wide || y >= tall) continue;
    if (world.tiles[y * wide + x] === own) bits |= 1 << n;
  }
  return bits;
}

/** The picture of what lies in a cell, and where in it. */
export function tileAt(
  kit: Kit,
  scene: Playing,
  column: number,
  row: number,
  cell: Span,
): { picture: Canvas; member: Member; at: Spot; row: number } | null {
  const { game, world, seconds } = scene;
  const kind = world.tiles[row * game.wide + column] ?? 0;
  const member = kit.cast[kind];
  if (kind === 0 || member === undefined) return null;
  const own = kit.palette.rowOf(kind);
  const step = Math.floor(seconds * 5 + column + row * 2) % 4;
  const { texture, reach, thing, nature } = member;
  if (texture !== null) {
    const isShut =
      nature.form !== 'tile' || !nature.solid || isSolid(game, world, kind);
    const picture = kit.tiling(
      {
        texture: isShut ? texture : 'dots',
        beside: besideOf(kit, scene, column, row),
        variant: (column * 7 + row * 13) % VARIANTS,
        pictured: Math.floor(seconds * 4) % 4,
      },
      cell,
    );
    return { picture, member, at: { x: 0, y: 0 }, row: own };
  }
  const wide = Math.max(3, Math.round(cell.wide * reach));
  const tall = Math.max(3, Math.round(cell.tall * reach));
  return {
    picture: kit.sheet.drawn(
      thing,
      { strides: step, faces: 8 },
      { wide, tall },
    ),
    member,
    at: {
      x: Math.floor((cell.wide - wide) / 2),
      y: Math.floor((cell.tall - tall) / 2),
    },
    row: own,
  };
}

/** Paints the road of a board that has one, for it to be told from what is beside it. */
export function layRoad(
  canvas: Canvas,
  kit: Kit,
  scene: Playing,
  flat: Flat,
): void {
  const { plan, wall } = kit.design.board;
  if (plan !== 'loop') return;
  const { game, world } = scene;
  eachCell(kit, scene, flat, (column, row, at) => {
    if (world.tiles[row * game.wide + column] === wall) return;
    const isOdd = (column + row) % 2 === 1;
    fill(canvas, { ...at, ...flat.cell }, INK.sky + (isOdd ? 9 : 7));
  });
}

/** Paints what lies in the cells. */
export function layTiles(
  canvas: Canvas,
  kit: Kit,
  scene: Playing,
  flat: Flat,
): void {
  eachCell(kit, scene, flat, (column, row, { x, y }) => {
    const tile = tileAt(kit, scene, column, row, flat.cell);
    if (tile === null) return;
    const { picture, member, at, row: inks } = tile;
    lay(canvas, picture, { x: x + at.x, y: y + at.y }, { inkRow: inks });
    const gleam = gleamOf(member, { x: column, y: row }, scene.seconds);
    if (gleam === null) return;
    const [right, top] = [flat.cell.wide * 0.75, flat.cell.tall * 0.25];
    layGleam(canvas, { x: x + right, y: y + top }, right / 2, gleam);
  });
}

/** The picture of a body as it is now, `cell` large to a cell. */
export function pictureOfActor(
  { sheet }: Kit,
  { member, strides, faces }: Actor,
  { wide, tall }: Span,
): Canvas {
  return sheet.drawn(
    member.thing,
    { strides, faces },
    {
      wide: Math.max(3, Math.round(wide * member.reach)),
      tall: Math.max(3, Math.round(tall * member.reach)),
    },
  );
}

/** Runs `put` for a body's place, and for each place beyond an edge it is also seen at. */
export function eachPlace(
  kit: Kit,
  { game }: Playing,
  { x, y }: Spot,
  put: (at: Spot) => void,
): void {
  const { across, along } = kit.goes;
  for (const dy of along ? [0, -game.tall, game.tall] : [0]) {
    for (const dx of across ? [0, -game.wide, game.wide] : [0]) {
      put({ x: x + dx, y: y + dy });
    }
  }
}

function layBeads(
  canvas: Canvas,
  { beads }: Shown,
  { origin, cell }: Flat,
): void {
  const bead = canvasOf(cell.wide, cell.tall);
  for (let y = 0; y < bead.tall; y += 1) {
    for (let x = 0; x < bead.wide; x += 1) {
      const across = (x + 0.5) / bead.wide - 0.5;
      const down = (y + 0.5) / bead.tall - 0.5;
      const far = across * across + down * down;
      if (far < 0.17) dot(bead, x, y, far < 0.06 ? SLOT.main : SLOT.shade);
    }
  }
  for (const { x, y, inkRow } of beads) {
    const at = {
      x: origin.x + (x - 0.5) * cell.wide,
      y: origin.y + (y - 0.5) * cell.tall,
    };
    lay(canvas, bead, at, { inkRow });
  }
}

/** Takes away all that is farther from the player than a dark place lets them see. */
export function darken(
  canvas: Canvas,
  kit: Kit,
  shown: Shown,
  { origin, cell, field }: Flat,
): void {
  const { litWithin } = kit.design.laws;
  if (litWithin === 0) return;
  const { x, y } = playerSpot(shown.scene, shown.actors);
  const [px, py] = [origin.x + x * cell.wide, origin.y + y * cell.tall];
  const flicker = Math.sin(shown.scene.seconds * 9) * 0.12;
  const reach = litWithin + flicker;
  const { wide, dots } = canvas;
  for (let row = field.y; row < field.y + field.tall; row += 1) {
    const down = (row - py) / cell.tall;
    for (let column = field.x; column < field.x + field.wide; column += 1) {
      const across = (column - px) / cell.wide;
      const far = across * across + down * down;
      if (far < (reach - 1) ** 2) continue;
      const isEdge = far < reach * reach && (row + column) % 2 === 0;
      if (!isEdge) dots[row * wide + column] = INK.black;
    }
  }
}

/** What of the canvas the pictures of bodies may be on: past the board where there is field about it, but not where the dark hides them. */
function roomOf(
  { design: { board, laws }, layout: { field } }: Kit,
  { origin, cell }: Flat,
): Box {
  const wide = board.wide * cell.wide;
  const tall = board.tall * cell.tall;
  if (laws.litWithin > 0) return { ...origin, wide, tall };
  const x = Math.min(origin.x, field.x);
  const y = Math.min(origin.y, field.y);
  return {
    x,
    y,
    wide: Math.max(origin.x + wide, field.x + field.wide) - x,
    tall: Math.max(origin.y + tall, field.y + field.tall) - y,
  };
}

/** Paints bodies, tail, what flies and what rises over a flat board. */
export function layBodies(
  canvas: Canvas,
  kit: Kit,
  shown: Shown,
  flat: Flat,
): void {
  const { scene, actors, beads } = shown;
  const { origin, cell } = flat;
  const place = ({ x, y }: Spot): Spot => ({
    x: origin.x + x * cell.wide,
    y: origin.y + y * cell.tall,
  });
  const { laws } = kit.design;
  const isSide = laws.pull === 'down' && laws.turnsEvery === 0;
  const room = roomOf(kit, flat);
  // A body goes out over an edge that does not stop it, and its picture with it.
  const isShutAcross = laws.edges === 'wall';
  const isShutAlong = isShutAcross || laws.edges === 'tube';
  if (beads.length > 0) layBeads(canvas, shown, flat);
  for (const actor of actors) {
    const { inkRow, flip, nth, member, isHidden } = actor;
    if (isHidden) continue;
    const picture = pictureOfActor(kit, actor, cell);
    const gleam = gleamOf(member, actor, scene.seconds);
    eachPlace(kit, scene, actor, (spot) => {
      const { x, y } = place(spot);
      const left = x - picture.wide / 2;
      // Where things fall it stands with its foot where the body's is.
      const top = isSide
        ? y + member.sole * cell.tall - picture.tall
        : y - picture.tall / 2;
      const right = room.x + room.wide - picture.wide;
      const foot = room.y + room.tall - picture.tall;
      const corner = {
        x: isShutAcross ? clamp(left, room.x, right) : left,
        y: isShutAlong ? clamp(top, room.y, foot) : top,
      };
      lay(canvas, picture, corner, { inkRow, flip });
      if (gleam !== null) {
        const at = { x: x + picture.wide / 4, y: corner.y + picture.tall / 4 };
        layGleam(canvas, at, picture.wide * 0.3, gleam);
      }
      if (nth !== null) {
        kit.font.write(
          canvas,
          String(nth),
          { x: x + 1, y: y - 3 },
          { ink: INK.text, align: 'middle', shadow: INK.box },
        );
      }
    });
  }
  for (const spark of sparksOf(kit, scene.marks)) {
    const { x, y } = place(spark);
    const wide = Math.max(1, Math.round(spark.across * cell.wide));
    const tall = Math.max(1, Math.round(spark.across * cell.tall));
    fill(canvas, { x: x - wide / 2, y: y - tall / 2, wide, tall }, spark.ink);
  }
  writeOver(canvas, kit, shown, ({ x, y, loft }) => place({ x, y: y - loft }));
}
