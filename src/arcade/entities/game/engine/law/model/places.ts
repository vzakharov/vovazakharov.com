import { HEADINGS } from '@/arcade/shared/headings';

import {
  isFaller,
  type KindId,
  NOTHING,
  type Place,
  YOU,
} from '../../../design';
import {
  alongRoad,
  AT,
  bring,
  cellAt,
  cellOf,
  chance,
  columnOf,
  type Game,
  heightIn,
  isGroundOf,
  isSolid,
  lay,
  lowerOf,
  NOBODY,
  OFF,
  type OnRoad,
  pick,
  PLAYER,
  real,
  rowOf,
  setReal,
  standIn,
  startOfRoad,
  tileAt,
  VX,
  VY,
  whole,
  type World,
  X,
  Y,
} from '../../world';

/** How many cells are tried before one that merely is free is taken. */
const TRIES = 60;

/** How far from the player nothing that is put `far` stands, in cells. */
const FAR = 6;

const between = (world: World, from: number, to: number): number =>
  from + pick(world, Math.max(1, to - from));

/** A cell for the `nth` of a heap: six in ten of each level above the lowest, and five levels at the most. */
function inHeap(game: Game, world: World, nth: number): number {
  const { levels, wide, tall, design } = game;
  const inside = (levels[whole(world, AT.down)] ?? [])
    .slice(1, 6)
    .map((level) =>
      level.filter((cell) => {
        const [x, y] = [columnOf(game, cell), rowOf(game, cell)];
        return (
          x > 0 &&
          y > 0 &&
          x < wide - 1 &&
          y < tall - 1 &&
          tileAt(world, cell) !== design.board.wall
        );
      }),
    );
  const rooms = inside.map(({ length }) =>
    Math.max(1, Math.floor(length * 0.6)),
  );
  let rest = nth % rooms.reduce((sum, room) => sum + room, 0);
  const at = rooms.findIndex((room) => {
    rest -= room;
    return rest < 0;
  });
  const level = inside[at] ?? [];
  return level[pick(world, level.length)] ?? OFF;
}

/** A cell where `place` would have the `nth` of a kind, whatever lies there. */
function proposed(
  game: Game,
  world: World,
  place: Place,
  nth: number,
): readonly [number, number] {
  const { wide, tall } = game;
  const anywhere = [pick(world, wide), pick(world, tall)] as const;
  switch (place) {
    case 'near': {
      const x = Math.floor(real(world, PLAYER, X));
      const y = Math.floor(real(world, PLAYER, Y));
      return [x + between(world, -4, 5), y + between(world, -4, 5)];
    }
    case 'centre': {
      return [
        Math.floor(wide / 2) + between(world, -1, 2),
        Math.floor(tall / 2) + between(world, -1, 2),
      ];
    }
    case 'edges': {
      const side = pick(world, 4);
      if (side === 0) return [1, anywhere[1]];
      if (side === 1) return [wide - 2, anywhere[1]];
      return [anywhere[0], side === 2 ? 1 : tall - 2];
    }
    case 'corners': {
      return [
        nth % 2 === 0
          ? between(world, 1, 3)
          : between(world, wide - 3, wide - 1),
        nth % 4 < 2 ? between(world, 1, 3) : between(world, tall - 3, tall - 1),
      ];
    }
    case 'top': {
      return [anywhere[0], between(world, 0, 2)];
    }
    case 'bottom': {
      return [anywhere[0], between(world, tall - 2, tall)];
    }
    case 'ranks': {
      const across = Math.max(3, Math.floor((wide - 4) / 2));
      return [2 + (nth % across) * 2, 1 + Math.floor(nth / across) * 2];
    }
    case 'across': {
      const isLow = real(world, PLAYER, Y) > tall / 2;
      return [anywhere[0], isLow ? 0 : tall - 1];
    }
    case 'clump': {
      const [cx, cy] = [Math.floor(wide * 0.5), Math.floor(tall * 0.35)];
      return [cx + between(world, -3, 4), cy + between(world, -2, 3)];
    }
    case 'heap': {
      const cell = inHeap(game, world, nth);
      return [columnOf(game, cell), rowOf(game, cell)];
    }
    case 'lanes': {
      const lanes = Math.max(1, tall - 5);
      return [anywhere[0], 2 + (nth % lanes)];
    }
    case 'ours':
    case 'theirs': {
      return standIn(game, place);
    }
    case 'toss': {
      const x = Math.floor(real(world, PLAYER, X)) + between(world, -3, 4);
      return [Math.max(1, Math.min(Math.floor(wide / 2) - 2, x)), 2];
    }
    case 'scattered':
    case 'far':
    case 'floor':
    case 'lattice':
    case 'core':
    case 'along':
    case 'start':
    case 'everywhere': {
      return anywhere;
    }
    default: {
      throw new TypeError(`Not a place: ${String(place satisfies never)}`);
    }
  }
}

/** Whether something can be stood in `cell`, `bodily` things only where no tile is solid. */
function isFree(
  game: Game,
  world: World,
  cell: number,
  bodily: boolean,
): boolean {
  if (cell === OFF) return false;
  const tile = tileAt(world, cell);
  // Ground that is dug holds whatever is buried in it.
  return bodily
    ? !isSolid(game, world, tile)
    : tile === NOTHING || game.tiles[tile]?.dug === true;
}

/** Whether something heavy stood in `cell` has ground under it. */
const hasFooting = (game: Game, world: World, cell: number): boolean => {
  const below = lowerOf(game, world, cell);
  return below === OFF || isSolid(game, world, tileAt(world, below));
};

/**
 * Where the `nth` of `kind` stands on the board's road; null for one that is
 * put anywhere else, or where there is no road.
 */
export function standOnRoad(
  game: Game,
  world: World,
  kind: KindId,
  nth: number,
): OnRoad | null {
  const { place, count } = game.design.kinds[kind]?.stock ?? {};
  if (place === 'along') return alongRoad(game, world, nth, count ?? 1);
  if (place !== 'start') return null;
  return startOfRoad(game, world, kind === YOU ? 0 : nth + 1);
}

/** A free cell for the `nth` of `kind`, by where its kind is put; `OFF` where there is none. */
export function cellFor(
  game: Game,
  world: World,
  kind: KindId,
  nth: number,
): number {
  const shape = game.design.kinds[kind];
  if (shape === undefined) return OFF;
  const road = standOnRoad(game, world, kind, nth);
  if (road !== null) return road.onCell;
  const { place } = shape.stock;
  const bodily = shape.form === 'body';
  const { control, laws } = game.design;
  const falls = isFaller(control);
  const stands =
    falls &&
    place !== 'heap' &&
    place !== 'toss' &&
    (!bodily || shape.heavy || shape.drive.do === 'still');
  const isKeptOff = kind !== YOU && place !== 'near' && bodily;
  let spare = OFF;
  for (let t = 0; t < TRIES; t += 1) {
    const [x, y] = proposed(game, world, place, nth);
    const cell =
      x < 0 || y < 0 || x >= game.wide || y >= game.tall
        ? OFF
        : cellAt(game, x + 0.5, y + 0.5);
    if (!isFree(game, world, cell, bodily)) continue;
    const dx = x + 0.5 - real(world, PLAYER, X);
    const dy = y + 0.5 - real(world, PLAYER, Y);
    const far = place === 'far' ? FAR : 3;
    if ((isKeptOff || place === 'far') && dx * dx + dy * dy < far * far)
      continue;
    spare = cell;
    if (!stands || hasFooting(game, world, cell)) return cell;
  }
  // Ground that is not below is little enough to be missed.
  if (stands && laws.pull !== 'down') {
    const footed = Array.from({ length: game.cells }, (_, cell) => cell).filter(
      (cell) =>
        isFree(game, world, cell, bodily) && hasFooting(game, world, cell),
    );
    return footed[pick(world, Math.max(1, footed.length))] ?? spare;
  }
  if (spare !== OFF || kind !== YOU) return spare;
  // Whatever else finds no room is left out; without the player there is no game.
  for (let cell = 0; cell < game.cells; cell += 1) {
    if (isFree(game, world, cell, bodily)) return cell;
  }
  return OFF;
}

/** Puts one more of `kind` in, where its kind comes in; nothing where there is no room. */
export function bringIn(
  game: Game,
  world: World,
  kind: KindId,
  nth: number = pick(world, 64),
): void {
  const shape = game.design.kinds[kind];
  const cell = cellFor(game, world, kind, nth);
  if (shape === undefined || cell === OFF) return;
  if (shape.form === 'tile') {
    lay(game, world, cell, kind);
    return;
  }
  const { place } = shape.stock;
  const row = rowOf(game, cell);
  // A row's own way along: neighbours go opposite ways.
  const heading =
    place === 'lanes'
      ? (row % 2) * (HEADINGS / 2)
      : standOnRoad(game, world, kind, nth)?.headed;
  const column = columnOf(game, cell);
  const body = bring(game, world, kind, column + 0.5, row + 0.5, heading);
  if (place !== 'toss' || body === NOBODY) return;
  setReal(world, body, VX, 0);
  setReal(world, body, VY, 0);
}

/** Lays `kind` over the board as thickly as `place` says. */
export function strew(
  game: Game,
  world: World,
  kind: KindId,
  place: 'lattice' | 'everywhere' | 'floor' | 'core' | 'ours' | 'theirs',
): void {
  const shape = game.design.kinds[kind];
  const count = shape?.stock.count ?? 0;
  for (let cell = 0; cell < game.cells; cell += 1) {
    if (place === 'ours' || place === 'theirs') {
      // A side's ground is in place of the wall there.
      if (isGroundOf(game, place, cell)) lay(game, world, cell, kind);
      continue;
    }
    const [x, y] = [columnOf(game, cell), rowOf(game, cell)];
    if (place === 'lattice' && (x % 3 !== 1 || y % 3 !== 1)) continue;
    if (place === 'floor' && y !== game.tall - 1) continue;
    const isCore = heightIn(game.design.board, 'centre', 0, cell) < count;
    if (place === 'core' && !isCore) continue;
    if (!isFree(game, world, cell, shape?.form === 'body')) continue;
    if (place !== 'floor' && cell === cellOf(game, world, PLAYER)) {
      continue;
    }
    if (shape?.form === 'tile') lay(game, world, cell, kind);
    else bring(game, world, kind, x + 0.5, y + 0.5);
  }
}

/** Brings back what is due back, one of each kind at a time. */
export function renew(game: Game, world: World): void {
  const tick = whole(world, AT.tick);
  for (const kind of game.renewed) {
    const due = whole(world, AT.due + kind);
    if (due === 0 || tick < due) continue;
    bringIn(game, world, kind);
    const stock = game.design.kinds[kind]?.stock;
    const wanted =
      (stock?.count ?? 0) + (stock?.more ?? 0) * (whole(world, AT.round) - 1);
    const isShort = whole(world, AT.counts + kind) < wanted;
    world.whole[AT.due + kind] = isShort ? tick + (stock?.again ?? 0) : 0;
  }
}

/** Whether a draw falls within `share`. */
export const happens = (world: World, share: number): boolean =>
  chance(world) < share;
