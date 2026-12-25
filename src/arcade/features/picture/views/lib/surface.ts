import { INK } from '../../colour';
import { CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import { playerSpot, type Shown } from './actors';
import { tileAt } from './flat';

/** How many dots each way a cell's picture has where it is not seen straight on. */
export const GRAIN = 16;

const FLOORS = ['checks', 'net', 'plates', 'rows', 'glass'] as const;
type Floor = (typeof FLOORS)[number];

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
  /** The ink at a place within a cell; 0 where there is none. */
  inkAt: (column: number, row: number, x: number, y: number) => number;
  /** Whether a place is too far from the player to be seen in the dark. */
  isDark: (x: number, y: number) => boolean;
  /** Whether another is the same to look at, but for the dark. */
  looksLike: (other: Surface) => boolean;
  inks: ReadonlyArray<Uint8Array | null>;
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
export const floorOf = ({ rolls, chip }: Kit): Floor =>
  rolls.among(
    'floor',
    CHIPS[chip].monitor === 'mono' ? (['net', 'glass'] as const) : FLOORS,
  );

export function surfaceOf(kit: Kit, shown: Shown, floor: Floor): Surface {
  const { scene } = shown;
  const { wide, tall } = scene.game;
  const talls = new Uint8Array(wide * tall);
  const inks: Array<Uint8Array | null> = [];
  const rows = new Uint8Array(wide * tall);
  const span = { wide: GRAIN, tall: GRAIN };
  for (let row = 0; row < tall; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      const cell = row * wide + column;
      const kind = kit.cast[scene.world.tiles[cell] ?? 0];
      const isLaid =
        kind !== undefined && kind.id !== 0 && kind.texture !== null;
      const tile = isLaid ? tileAt(kit, scene, column, row, span) : null;
      inks.push(tile?.picture.dots ?? null);
      rows[cell] = tile?.row ?? 0;
      talls[cell] = Number(isLaid && kind.isTall);
    }
  }
  return {
    wide,
    tall,
    talls,
    inks,
    looksLike: (other) => inks.every((own, n) => own === other.inks[n]),
    inkAt: (column, row, x, y) => {
      const cell = row * wide + column;
      const own = inks[cell];
      if (own !== null && own !== undefined) {
        const at = Math.floor(y * GRAIN) * GRAIN + Math.floor(x * GRAIN);
        const slot = own[at] ?? 0;
        if (slot !== 0) return (rows[cell] ?? 0) * 8 + slot;
        if (talls[cell] === 1) return (rows[cell] ?? 0) * 8 + 6;
      }
      return floorInk(floor, column, row, x, y);
    },
    isDark: darkOf(kit, shown),
  };
}
