import type { Canvas } from '../../canvas';
import { INK, SLOT } from '../../colour';
import { CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import { playerSpot, type Shown } from './actors';
import { tileAt } from './flat';

/** How many dots each way a cell's picture has where it is not seen straight on. */
export const GRAIN = 16;

const FLOOR_WAYS = ['checks', 'net', 'plates', 'rows', 'glass'] as const;
type Floor = (typeof FLOOR_WAYS)[number];

/** What an empty cell is: `x` and `y` from 0 to 1 within it. 0 where what is behind the board shows. */
function floorInk(
  floor: Floor,
  column: number,
  row: number,
  x: number,
  y: number,
): number {
  const isOdd = ((column + row) & 1) === 1;
  switch (floor) {
    case 'checks': {
      return INK.sky + (isOdd ? 11 : 6);
    }
    case 'net': {
      return INK.sky + (x < 0.07 || y < 0.07 ? 18 : 3);
    }
    case 'plates': {
      const isEdge = x < 0.07 || y < 0.07;
      return INK.sky + (isEdge ? 2 : x > 0.9 || y > 0.9 ? 15 : 9);
    }
    case 'rows': {
      return INK.sky + ((row & 1) === 1 ? 11 : 6);
    }
    case 'glass': {
      return x < 0.07 || y < 0.07 ? INK.sky + 18 : 0;
    }
    default: {
      throw new TypeError(`Not a floor: ${String(floor satisfies never)}`);
    }
  }
}

/** What a wall's face is in, by what its top is: a step darker, and another on the sides that look east and west. */
export const FACES = [
  [0, 2, 2, 1, 5, 5, 6, 3],
  [0, 5, 5, 2, 5, 6, 6, 2],
] as const;

/** A board to be looked at aslant: any dot of it by its place, in inks. */
export type Surface = {
  wide: number;
  tall: number;
  /** Whether each cell stands up from the floor. */
  talls: Uint8Array;
  /** Every cell's inks one cell after another, `GRAIN` rows of `GRAIN` each; 0 where there is none. */
  inks: Uint8Array;
  /** The ink at a place within a cell. */
  inkAt: (column: number, row: number, x: number, y: number) => number;
  /** Whether a place is too far from the player to be seen in the dark. */
  isDark: (x: number, y: number) => boolean;
  /** One more whenever any of its inks is another. */
  edition: number;
};

/** Whether a place is too far from the player to be seen, in a game played in the dark. */
export function darkOf(
  { goes, design }: Kit,
  { scene, actors }: Shown,
): (x: number, y: number) => boolean {
  const { laws, board } = design;
  if (laws.dark === 0) return () => false;
  const you = playerSpot(scene, actors);
  return (x, y) => {
    let [dx, dy] = [Math.abs(x - you.x), Math.abs(y - you.y)];
    if (goes.across) dx = Math.min(dx, board.wide - dx);
    if (goes.along) dy = Math.min(dy, board.tall - dy);
    return dx * dx + dy * dy > laws.dark * laws.dark;
  };
}

/** What the floor is: no more than lines where a screen of dots is all there is between light and dark. */
const floorOf = ({ rolls, chip }: Kit): Floor =>
  rolls.among(
    'floor',
    CHIPS[chip].monitor === 'mono' ? (['net', 'glass'] as const) : FLOOR_WAYS,
  );

/** What gives a machine's board as a scene has it: the one surface each time, only what is another in it painted anew. */
export function surfacesOf(kit: Kit): (shown: Shown) => Surface {
  const { wide, tall } = kit.design.board;
  const floor = floorOf(kit);
  const cells = wide * tall;
  const talls = new Uint8Array(cells);
  const inks = new Uint8Array(cells * GRAIN * GRAIN);
  const laid: Array<string | undefined> = [];
  const pictures: Array<Canvas | null> = [];
  const span = { wide: GRAIN, tall: GRAIN };

  const paint = (
    cell: number,
    tile: ReturnType<typeof tileAt> | null,
  ): void => {
    const [column, row] = [cell % wide, Math.floor(cell / wide)];
    const own = (tile?.row ?? 0) * 8;
    for (let at = 0; at < GRAIN * GRAIN; at += 1) {
      const slot = tile?.picture.dots[at] ?? 0;
      const x = ((at % GRAIN) + 0.5) / GRAIN;
      const y = (Math.floor(at / GRAIN) + 0.5) / GRAIN;
      inks[cell * GRAIN * GRAIN + at] =
        slot === 0
          ? talls[cell] === 1
            ? own + SLOT.dark
            : floorInk(floor, column, row, x, y)
          : own + slot;
    }
  };
  const inkAt: Surface['inkAt'] = (column, row, x, y) =>
    inks[
      (row * wide + column) * GRAIN * GRAIN +
        Math.floor(y * GRAIN) * GRAIN +
        Math.floor(x * GRAIN)
    ] ?? 0;

  let edition = 0;
  return (shown) => {
    const { scene } = shown;
    let isSame = true;
    for (let cell = 0; cell < cells; cell += 1) {
      const kind = kit.cast[scene.world.tiles[cell] ?? 0];
      const isLaid =
        kind !== undefined && kind.id !== 0 && kind.texture !== null;
      const [column, row] = [cell % wide, Math.floor(cell / wide)];
      const tile = isLaid ? tileAt(kit, scene, column, row, span) : null;
      const picture = tile?.picture ?? null;
      const key = tile === null ? '' : String(tile.row);
      if (laid[cell] === key && pictures[cell] === picture) continue;
      [laid[cell], pictures[cell], isSame] = [key, picture, false];
      talls[cell] = Number(isLaid && kind.isTall);
      paint(cell, tile);
    }
    if (!isSame) edition += 1;
    return {
      wide,
      tall,
      talls,
      inks,
      inkAt,
      isDark: darkOf(kit, shown),
      edition,
    };
  };
}
