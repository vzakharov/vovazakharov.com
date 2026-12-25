import { type KindId, NOTHING, type Shape, TICKS, YOU } from '../../design';
import {
  cellAt,
  cellBeside,
  gapAcross,
  gapAlong,
  isSolid,
  lay,
  OFF,
} from './board';
import { bring, NOBODY, paceOf, pick, removeAll } from './bodies';
import type { Game, Tell } from './game';
import { isPressed, PAD, stickOf } from './input';
import { meet } from './meeting';
import {
  AT,
  kindOf,
  MOST_KINDS,
  MX,
  MY,
  PLAYER,
  real,
  setReal,
  tileAt,
  whole,
  type World,
  X,
  Y,
} from './world';

/** Ticks from one step across to the next while the stick is held, and from row to row while it is held down. */
const ACROSS = 6;
const HURRIED = 2;

/** Ticks a piece has at the top before a stick still held down hurries it. */
const GRACE = 6;

/** Where a turned piece goes that has no room where it is: the nearest of these that is free. */
const NUDGES = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [2, 0],
  [-2, 0],
  [0, -2],
] as const;

/** A piece as it is turned, by where the corner of its box is. */
type Spot = { left: number; top: number; form: number };

const shapeOf = ({ forms }: Game, form: number): Shape =>
  forms[Math.floor(form / 4)]?.[form % 4] ?? [];

const cellsOf = (game: Game, { left, top, form }: Spot): readonly number[] =>
  shapeOf(game, form).map(([dx, dy]) =>
    cellAt(game, left + dx + 0.5, top + dy + 0.5),
  );

/** The bodies the piece is of, each a cell of it, in the order of its shape's. */
function partsOf(world: World): readonly number[] {
  const parts: number[] = [];
  for (let body = 0; body < whole(world, AT.bodies); body += 1) {
    if (kindOf(world, body) === YOU) parts.push(body);
  }
  return parts;
}

function spotOf(game: Game, world: World): Spot {
  const form = whole(world, AT.form);
  const [[dx, dy] = [0, 0]] = shapeOf(game, form);
  return {
    left: Math.floor(real(world, PLAYER, X)) - dx,
    top: Math.floor(real(world, PLAYER, Y)) - dy,
    form,
  };
}

/** Whether a piece comes to rest against `cell`: on any tile but one it has business with, or that is open just now. */
function isShut(game: Game, world: World, cell: number): boolean {
  if (cell === OFF) return true;
  const tile = tileAt(world, cell);
  if (tile === NOTHING) return false;
  if ((game.tiles[tile]?.blinks ?? 0) > 0) return isSolid(game, world, tile);
  return (game.meets[YOU * MOST_KINDS + tile] ?? null) === null;
}

const isRoom = (game: Game, world: World, spot: Spot): boolean =>
  cellsOf(game, spot).every((cell) => !isShut(game, world, cell));

function put(game: Game, world: World, spot: Spot): void {
  const cells = cellsOf(game, spot);
  for (const [nth, body] of partsOf(world).entries()) {
    const cell = cells[nth] ?? OFF;
    if (cell === OFF) continue;
    const x = (cell % game.wide) + 0.5;
    const y = Math.floor(cell / game.wide) + 0.5;
    setReal(world, body, MX, gapAcross(game, real(world, body, X), x));
    setReal(world, body, MY, gapAlong(game, real(world, body, Y), y));
    setReal(world, body, X, x);
    setReal(world, body, Y, y);
  }
  world.whole[AT.form] = spot.form;
}

/** Where a piece comes in: as high up and as near the middle as the walls alone let it. */
function entryOf(game: Game, world: World, form: number): Spot {
  const { wide, tall, design } = game;
  const shape = shapeOf(game, form);
  const width = Math.max(...shape.map(([x]) => x)) + 1;
  const middle = Math.floor((wide - width) / 2);
  const side = pick(world, 2) === 0 ? 1 : -1;
  const { wall } = design.board;
  const isWalled = (cell: number): boolean =>
    cell === OFF || (wall !== NOTHING && tileAt(world, cell) === wall);
  for (let top = -1; top < tall / 2; top += 1) {
    for (let far = 0; far < wide; far += 1) {
      const step = Math.ceil(far / 2) * (far % 2 === 0 ? -side : side);
      const spot = { left: middle + step, top, form };
      if (!cellsOf(game, spot).some((cell) => isWalled(cell))) return spot;
    }
  }
  return { left: middle, top: 0, form };
}

/** Takes what was laid in the upper part of the board off it. */
function makeRoom(game: Game, world: World, of: KindId): void {
  for (let cell = 0; cell < game.cells * 0.6; cell += 1) {
    if (tileAt(world, cell) === of) lay(game, world, cell, NOTHING);
  }
}

/** Has the next piece come in; where there is no room for it, that is a life. */
export function enterPiece(game: Game, world: World, tell: Tell): void {
  const { falling } = game.design;
  if (falling === undefined) return;
  const draw = (): number => pick(world, falling.shapes.length) + 1;
  const now = whole(world, AT.coming) || draw();
  world.whole[AT.coming] = draw();
  const spot = entryOf(game, world, (now - 1) * 4);
  if (!isRoom(game, world, spot)) {
    tell('die', YOU, game.wide / 2, 1);
    makeRoom(game, world, falling.of);
    world.whole[AT.lives] = whole(world, AT.lives) - 1;
    world.whole[AT.away] = TICKS;
    return;
  }
  for (const cell of cellsOf(game, spot)) {
    const y = Math.floor(cell / game.wide) + 0.5;
    bring(game, world, YOU, (cell % game.wide) + 0.5, y, 0);
  }
  world.whole[AT.form] = spot.form;
  world.whole[AT.came] = whole(world, AT.tick);
  world.whole[AT.fell] = whole(world, AT.tick) + GRACE;
}

/** The spot below `spot`, as far down as there is room. */
function restOf(game: Game, world: World, spot: Spot): Spot {
  let rest = spot;
  for (let top = spot.top + 1; top < game.tall; top += 1) {
    const next = { ...spot, top };
    if (!isRoom(game, world, next)) break;
    rest = next;
  }
  return rest;
}

/** The cells the piece would come to rest in were it let fall from where it is; none where there is no piece. */
export const restingCells = (game: Game, world: World): readonly number[] =>
  kindOf(world, PLAYER) === YOU
    ? cellsOf(game, restOf(game, world, spotOf(game, world)))
    : [];

/** Has the piece meet from above whoever is right under it. */
function comeOn(game: Game, world: World, tell: Tell): void {
  for (const part of partsOf(world)) {
    const cell = cellAt(game, real(world, part, X), real(world, part, Y));
    const below = cellBeside(game, cell, 0, 1);
    setReal(world, part, MY, 1);
    for (let body = 1; body < whole(world, AT.bodies); body += 1) {
      const kind = kindOf(world, body);
      if (kind === NOBODY || kind === YOU) continue;
      const at = cellAt(game, real(world, body, X), real(world, body, Y));
      if (at === below) meet(game, world, part, body, OFF, tell);
      if (kindOf(world, PLAYER) !== YOU) return;
    }
  }
}

/** The piece a row further down, or, where it cannot go, at rest, and the next one in. */
function sink(game: Game, world: World, tell: Tell): void {
  const spot = spotOf(game, world);
  const down = { ...spot, top: spot.top + 1 };
  world.whole[AT.fell] = whole(world, AT.tick);
  if (isRoom(game, world, down)) {
    comeOn(game, world, tell);
    if (kindOf(world, PLAYER) === YOU) put(game, world, down);
    return;
  }
  const of = game.design.falling?.of ?? NOTHING;
  tell('drop', of, real(world, PLAYER, X), real(world, PLAYER, Y));
  for (const cell of cellsOf(game, spot)) lay(game, world, cell, of);
  removeAll(game, world, YOU);
  enterPiece(game, world, tell);
}

/** Has the piece go across, turn and come down, as the stick and the button say. */
export function guidePiece(game: Game, world: World, tell: Tell): void {
  const [sx, sy] = stickOf(world);
  const tick = whole(world, AT.tick);
  const input = whole(world, AT.input);
  const was = whole(world, AT.was);
  world.whole[AT.was] = input;
  for (const part of partsOf(world)) {
    setReal(world, part, MX, 0);
    setReal(world, part, MY, 0);
  }
  const isNew = (bit: number): boolean =>
    (input & bit) !== 0 && (was & bit) === 0;
  const isTurned =
    isNew(PAD.up) ||
    (game.design.deed === null && isPressed(world) && isNew(PAD.button));
  if (isTurned) {
    const { left, top, form } = spotOf(game, world);
    const turned = form - (form % 4) + ((form + 1) % 4);
    const spot = NUDGES.map(([dx, dy]) => ({
      left: left + dx,
      top: top + dy,
      form: turned,
    })).find((one) => isRoom(game, world, one));
    if (spot !== undefined) put(game, world, spot);
  }
  if (isNew(PAD.left) || isNew(PAD.right)) world.whole[AT.pushed] = tick;
  if (sx !== 0 && (tick - whole(world, AT.pushed)) % ACROSS === 0) {
    const spot = spotOf(game, world);
    const beside = { ...spot, left: spot.left + sx };
    if (isRoom(game, world, beside)) put(game, world, beside);
  }
  const slow = Math.max(HURRIED, Math.round(1 / paceOf(game, world, YOU)));
  const every = sy > 0 ? HURRIED : slow;
  if (tick - whole(world, AT.fell) >= every) sink(game, world, tell);
}
