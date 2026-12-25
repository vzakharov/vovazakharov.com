import { type Canvas, canvasOf, fill, lay, type Spot } from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import type { Gaze } from '../model/sight';
import { type Painter, playerSpot, type Shown } from './actors';
import { backdropOf } from './ground';
import { shakeOf } from './sparks';
import { type Depths, layStanding } from './stand';
import { FACES, floorOf, type Surface, surfaceOf } from './surface';

/** A board set aslant: where a step across and a step down it go on the canvas, in dots, and where its corner is. */
type Slant = {
  across: Spot;
  down: Spot;
  origin: Spot;
  /** How many dots tall what stands is. */
  up: number;
};

/** Ways to set a board aslant: a step across, and a step down, each of whose greater part is the way the stick is pushed. */
const SLANTS: ReadonlyArray<readonly [Spot, Spot]> = [
  [
    { x: 1, y: 0 },
    { x: 0, y: 0.78 },
  ],
  [
    { x: 1, y: 0 },
    { x: -0.36, y: 0.72 },
  ],
  [
    { x: 1, y: 0 },
    { x: 0.36, y: 0.72 },
  ],
  [
    { x: 0.94, y: 0.3 },
    { x: -0.52, y: 0.66 },
  ],
  [
    { x: 0.94, y: -0.3 },
    { x: 0.52, y: 0.66 },
  ],
];

function slantOf({ design, layout, rolls }: Kit): Slant {
  const { field } = layout;
  const { wide, tall } = design.board;
  const [across, down] = rolls.among('slant', SLANTS);
  const stands = rolls.among('slant/up', [0.55, 0.75, 0.95]);
  const corners = [
    [0, 0],
    [wide, 0],
    [0, tall],
    [wide, tall],
  ].map(([x = 0, y = 0]) => ({
    x: across.x * x + down.x * y,
    y: across.y * x + down.y * y,
  }));
  const xs = corners.map(({ x }) => x);
  const ys = corners.map(({ y }) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const span = {
    wide: Math.max(...xs) - left,
    tall: Math.max(...ys) - top + stands + 0.4,
  };
  const side = Math.min(
    (field.wide - 6) / span.wide,
    (field.tall - 6) / span.tall,
  );
  return {
    across: { x: across.x * side, y: across.y * side },
    down: { x: down.x * side, y: down.y * side },
    origin: {
      x: field.x + (field.wide - span.wide * side) / 2 - left * side,
      y: field.y + (field.tall - span.tall * side) / 2 + (stands - top) * side,
    },
    up: Math.round(stands * side),
  };
}

/** How many dots deep the board itself is, where its near edges are seen. */
const SLAB = 5;

/** Paints the board, and into `depths` how near what stands on it is. */
function layBoard(
  canvas: Canvas,
  depths: Depths,
  { design, layout: { field } }: Kit,
  surface: Surface,
  { across, down, origin, up }: Slant,
): void {
  const { wide, tall } = design.board;
  const area = across.x * down.y - across.y * down.x;
  // How far on the board a step of one dot down the canvas goes.
  const stepX = -down.x / area;
  const stepY = across.x / area;
  const lean = across.y / down.y;
  for (let row = field.y; row < field.y + field.tall; row += 1) {
    for (let column = field.x; column < field.x + field.wide; column += 1) {
      const [dx, dy] = [column + 0.5 - origin.x, row + 0.5 - origin.y];
      const floorX = (dx * down.y - dy * down.x) / area;
      const floorY = (dy * across.x - dx * across.y) / area;
      const at = row * canvas.wide + column;
      // From the height of what stands down to the floor: the first met is seen.
      for (let over = up; over >= -SLAB; over -= 1) {
        const x = floorX + stepX * over;
        const y = floorY + stepY * over;
        if (x < 0 || y < 0 || x >= wide || y >= tall) continue;
        const [cellX, cellY] = [Math.floor(x), Math.floor(y)];
        const isTall = surface.talls[cellY * wide + cellX] === 1;
        if (over > 0 && !isTall) continue;
        const ink = surface.inkAt(cellX, cellY, x - cellX, y - cellY);
        if (over < 0) {
          canvas.dots[at] = INK.sky + 5;
          break;
        }
        if (isTall) {
          const isTop = over === up;
          const isAside = !isTop && cellAside(x, y, cellX, cellY, stepX, stepY);
          const face = FACES[isAside ? 1 : 0][ink & 7] ?? 0;
          canvas.dots[at] = isTop ? ink : (ink & ~7) + face;
          depths[at] = -(y + x * lean);
          break;
        }
        if (ink !== 0) canvas.dots[at] = ink;
        break;
      }
    }
  }
}

/** Whether a face met at a place is one that looks east or west: the dot before was past the cell's side, not its foot. */
const cellAside = (
  x: number,
  y: number,
  cellX: number,
  cellY: number,
  stepX: number,
  stepY: number,
): boolean =>
  Math.floor(x + stepX) !== cellX && Math.floor(y + stepY) === cellY;

/** The board as `slant` has it, as a gaze. */
const gazeBy = ({ layout }: Kit, slant: Slant): Gaze => ({
  field: layout.field,
  walls: 1,
  holds: 'squat',
  swell: 1.45,
  isOnce: false,
  isBent: false,
  leaves: null,
  horizonOf: null,
  sightOf: ({ scene }) => {
    const { across, down, origin, up } = slant;
    const shake = shakeOf(scene.marks);
    const lean = across.y / down.y;
    return (x, y, high) => ({
      x: origin.x + across.x * x + down.x * y + shake.x * 6,
      y: origin.y + across.y * x + down.y * y - high * up + shake.y * 6,
      size: Math.max(across.x, down.y),
      far: -(y + x * lean),
    });
  },
});

export const raisedGazeOf = (kit: Kit): Gaze => gazeBy(kit, slantOf(kit));

/** The board set aslant, what is solid standing up from it. */
export function raisedOf(kit: Kit): Painter {
  const { design, rolls, layout } = kit;
  const { field } = layout;
  const slant = slantOf(kit);
  const { across, down, origin } = slant;
  const gaze = gazeBy(kit, slant);
  const floor = floorOf(rolls);
  const backdrop = backdropOf(kit, false);
  let known: { surface: Surface; board: Canvas; depths: Depths } | null = null;
  const boardOf = (
    surface: Surface,
    wide: number,
    tall: number,
  ): { board: Canvas; depths: Depths } => {
    if (known?.surface.looksLike(surface) === true) return known;
    const board = canvasOf(wide, tall);
    const depths = new Float32Array(wide * tall).fill(Number.POSITIVE_INFINITY);
    layBoard(board, depths, kit, surface, slant);
    known = { surface, board, depths };
    return known;
  };
  const hide = (canvas: Canvas, { isDark }: Surface): void => {
    const area = across.x * down.y - across.y * down.x;
    for (let row = field.y; row < field.y + field.tall; row += 1) {
      for (let column = field.x; column < field.x + field.wide; column += 1) {
        const [dx, dy] = [column - origin.x, row - origin.y];
        const x = (dx * down.y - dy * down.x) / area;
        const y = (dy * across.x - dx * across.y) / area;
        if (isDark(x, y)) canvas.dots[row * canvas.wide + column] = INK.black;
      }
    }
  };
  return (canvas: Canvas, shown: Shown) => {
    const { scene, actors } = shown;
    const surface = surfaceOf(kit, shown, floor);
    const isDark = design.laws.dark > 0;
    if (!isDark) backdrop(canvas, field, scene.seconds, 0);
    const { board, depths } = boardOf(surface, canvas.wide, canvas.tall);
    lay(canvas, board, { x: 0, y: 0 });
    const sight = gaze.sightOf(shown);
    layStanding(canvas, kit, shown, gaze, { sight, surface, depths });
    if (isDark) hide(canvas, surface);
    // A mark under the player, to be found by among many.
    const you = playerSpot(scene, actors);
    const seen = sight(you.x, you.y, 2.4);
    if (seen !== null && Math.floor(scene.seconds * 3) % 2 === 0) {
      fill(canvas, { x: seen.x - 2, y: seen.y, wide: 4, tall: 1 }, INK.text);
      fill(
        canvas,
        { x: seen.x - 1, y: seen.y + 1, wide: 2, tall: 1 },
        INK.text,
      );
    }
  };
}
