import type { Cornered } from '@/scene/shared/lib/plane';

import { PAD } from '@/arcade/shared/pad';

import {
  isToPoint,
  type KindId,
  NOTHING,
  type Shape,
  TICKS,
  YOU,
} from '../../../design';
import {
  AT,
  bring,
  cellAt,
  cellBeside,
  cellOf,
  type Game,
  gapAcross,
  gapAlong,
  heightOf,
  isPressed,
  isSolid,
  keptDown,
  kindOf,
  lay,
  MOST_KINDS,
  MX,
  MY,
  NOBODY,
  OFF,
  paceOf,
  pick,
  placeOf,
  PLAYER,
  real,
  removeAll,
  setReal,
  type Step,
  stepOf,
  stickOf,
  type Tell,
  tileAt,
  whole,
  type World,
  X,
  Y,
} from '../../world';
import { meet } from './meeting';

/**
 * Ticks from one step across to the next while the stick is held, and from row
 * to row while it is held down.
 */
const ACROSS = 6;
const HURRIED = 2;

/** Ticks a piece has at the top before a stick still held down hurries it. */
const GRACE = 6;

/** What is held to go down each way, by quarter turns from down; half a turn on from it turns the piece. */
const PADS = [PAD.down, PAD.left, PAD.up, PAD.right] as const;

const padFor = (quarters: number): number => PADS[quarters % 4] ?? 0;

/** What is held to hurry the piece on, to turn it, and to take it to either side, as it goes down now. */
export function holdsOf(world: World) {
  const way = whole(world, AT.way);
  return {
    on: padFor(way),
    turn: padFor(way + 2),
    across: [padFor(way + 1), padFor(way + 3)] as const,
  };
}

/**
 * Where a turned piece goes that has no room where it is, across and down: the
 * nearest of these that is free.
 */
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

/**
 * A piece as it is turned, by where the corner of its box is, and the way it
 * goes down, in quarter turns from down.
 */
type Spot = Cornered & { form: number; quarter: number };

const shapeOf = ({ forms }: Game, form: number): Shape =>
  forms[Math.floor(form / 4)]?.[form % 4] ?? [];

const cellsOf = (game: Game, { left, top, form }: Spot): readonly number[] =>
  shapeOf(game, form).map(([dx, dy]) =>
    cellAt(game, left + dx + 0.5, top + dy + 0.5),
  );

const boxOf = ({ boxes }: Game, form: number): Step =>
  boxes[Math.floor(form / 4)]?.[form % 4] ?? [1, 1];

const middleOf = (game: Game, { left, top, form }: Spot): Step => {
  const [wide, tall] = boxOf(game, form);
  return [left + wide / 2, top + tall / 2];
};

const moved = (
  { left, top, form, quarter }: Spot,
  [dx, dy]: Step,
  on = quarter,
): Spot => ({ left: left + dx, top: top + dy, form, quarter: on });

/** `across` cells to the right and `on` cells down, for whatever goes down `way`. */
function stepFor(way: number, across: number, on: number): Step {
  const [dx, dy] = stepOf(way);
  return [across * dy + on * dx, on * dy - across * dx];
}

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
    quarter: whole(world, AT.way),
  };
}

/**
 * Whether a piece comes to rest against `cell`: on any tile but one it has
 * business with, or that is open just now.
 */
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
  world.whole[AT.way] = spot.quarter;
}

/**
 * Where a piece that goes down `way` comes in: as high up and as near the
 * middle as the walls alone let it.
 */
function entryOf(game: Game, world: World, form: number, way: number): Spot {
  const { wide, tall, design } = game;
  const [boxWide, boxTall] = boxOf(game, form);
  const [dx, dy] = stepOf(way);
  const [long, broad] = dx === 0 ? [tall, wide] : [wide, tall];
  const [length, breadth] = dx === 0 ? [boxTall, boxWide] : [boxWide, boxTall];
  const middle = Math.floor((broad - breadth) / 2);
  const side = pick(world, 2) === 0 ? 1 : -1;
  const { wall } = design.board;
  const isWalled = (cell: number): boolean =>
    cell === OFF || (wall !== NOTHING && tileAt(world, cell) === wall);
  // Where it is down to the edges, the highest there is is the middle.
  const isInside = isToPoint(design.laws.pull) && whole(world, AT.down) === 2;
  const first = isInside ? Math.floor((long - length) / 2) : -1;
  const at = (gone: number, across: number): Spot => {
    const along = dx + dy > 0 ? gone : long - length - gone;
    const [left, top] = dx === 0 ? [across, along] : [along, across];
    return { left, top, form, quarter: way };
  };
  for (let gone = first; gone < first + 1 + long / 2; gone += 1) {
    for (let far = 0; far < broad; far += 1) {
      const step = Math.ceil(far / 2) * (far % 2 === 0 ? -side : side);
      const spot = at(gone, middle + step);
      if (!cellsOf(game, spot).some((cell) => isWalled(cell))) return spot;
    }
  }
  return at(0, middle);
}

/**
 * The ways down a piece may come in going, in the order they are tried: all
 * four where down is to a point or from it.
 */
function waysIn(game: Game, world: World): readonly number[] {
  if (!isToPoint(game.design.laws.pull)) return [whole(world, AT.down)];
  const first = pick(world, 4);
  return [0, 1, 2, 3].map((n) => (first + n) % 4);
}

/** Takes what was laid in the upper part of the board off it. */
function makeRoom(game: Game, world: World, of: KindId): void {
  const levels = game.levels[whole(world, AT.down)]?.length ?? 0;
  for (let cell = 0; cell < game.cells; cell += 1) {
    if (tileAt(world, cell) !== of) continue;
    if (heightOf(game, world, cell) >= levels * 0.4) {
      lay(game, world, cell, NOTHING);
    }
  }
}

/** Has the next piece come in; where there is no room for it, that is a life. */
export function enterPiece(game: Game, world: World, tell: Tell): void {
  const { falling } = game.design;
  if (falling === undefined) return;
  const draw = (): number => pick(world, falling.shapes.length) + 1;
  const now = whole(world, AT.coming) || draw();
  world.whole[AT.coming] = draw();
  let spot: Spot | null = null;
  for (const way of waysIn(game, world)) {
    spot = entryOf(game, world, (now - 1) * 4, way);
    if (isRoom(game, world, spot)) break;
  }
  if (spot === null) return;
  if (!isRoom(game, world, spot)) {
    tell('die', YOU, ...middleOf(game, spot));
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
  world.whole[AT.way] = spot.quarter;
  world.whole[AT.came] = whole(world, AT.tick);
  world.whole[AT.fell] = whole(world, AT.tick) + GRACE;
}

/** The spot a cell further down from `spot`; null where nowhere is lower. */
function below(game: Game, world: World, spot: Spot): Spot | null {
  const [x, y] = middleOf(game, spot);
  const way = keptDown(game, world, x, y, spot.quarter);
  return way === null ? null : moved(spot, stepOf(way), way);
}

/** The spot below `spot`, as far down as there is room. */
function restOf(game: Game, world: World, spot: Spot): Spot {
  let rest = spot;
  for (let gone = 0; gone < game.wide + game.tall; gone += 1) {
    const next = below(game, world, rest);
    if (next === null || !isRoom(game, world, next)) break;
    rest = next;
  }
  return rest;
}

/**
 * The cells the piece would come to rest in were it let fall from where it is;
 * none where there is no piece.
 */
export const restingCells = (game: Game, world: World): readonly number[] =>
  kindOf(world, PLAYER) === YOU
    ? cellsOf(game, restOf(game, world, spotOf(game, world)))
    : [];

/** Has the piece, about to go down `way`, meet from above whoever is right under it. */
function comeOn(game: Game, world: World, way: number, tell: Tell): void {
  const [dx, dy] = stepOf(way);
  world.whole[AT.way] = way;
  for (const part of partsOf(world)) {
    const cell = cellOf(game, world, part);
    const under = cellBeside(game, cell, dx, dy);
    setReal(world, part, dx === 0 ? MY : MX, dx + dy);
    for (let body = 1; body < whole(world, AT.bodies); body += 1) {
      const kind = kindOf(world, body);
      if (kind === NOBODY || kind === YOU) continue;
      const at = cellOf(game, world, body);
      if (at === under) meet(game, world, part, body, OFF, tell);
      if (kindOf(world, PLAYER) !== YOU) return;
    }
  }
}

/** The piece a cell further down, or, where it cannot go, at rest, and the next one in. */
function sink(game: Game, world: World, tell: Tell): void {
  const spot = spotOf(game, world);
  const down = below(game, world, spot);
  world.whole[AT.fell] = whole(world, AT.tick);
  if (down !== null && isRoom(game, world, down)) {
    comeOn(game, world, down.quarter, tell);
    if (kindOf(world, PLAYER) === YOU) put(game, world, down);
    return;
  }
  const of = game.design.falling?.of ?? NOTHING;
  tell('drop', of, ...placeOf(world, PLAYER));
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
  const way = whole(world, AT.way);
  const [dx, dy] = stepOf(way);
  const isTurned =
    isNew(padFor(way + 2)) ||
    (game.design.deed === null && isPressed(world) && isNew(PAD.button));
  if (isTurned) {
    const now = spotOf(game, world);
    const { form } = now;
    const turned = { ...now, form: form - (form % 4) + ((form + 1) % 4) };
    const spot = NUDGES.map(([across, on]) =>
      moved(turned, stepFor(way, across, on)),
    ).find((one) => isRoom(game, world, one));
    if (spot !== undefined) put(game, world, spot);
  }
  if (isNew(padFor(way + 1)) || isNew(padFor(way + 3)))
    world.whole[AT.pushed] = tick;
  const pushed = dx === 0 ? sx : sy;
  if (pushed !== 0 && (tick - whole(world, AT.pushed)) % ACROSS === 0) {
    const across: Step = dx === 0 ? [pushed, 0] : [0, pushed];
    const beside = moved(spotOf(game, world), across);
    if (isRoom(game, world, beside)) put(game, world, beside);
  }
  const slow = Math.max(HURRIED, Math.round(1 / paceOf(game, world, YOU)));
  const every = sx * dx + sy * dy > 0 ? HURRIED : slow;
  if (tick - whole(world, AT.fell) >= every) sink(game, world, tell);
}
