import { type Box, canvasOf, fill, lay, modulo, type Spot } from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import type { Gaze } from '../model/sight';
import { type Painter, playerSpot } from './actors';
import { backdropOf } from './ground';
import { shakeOf } from './sparks';
import { layStanding } from './stand';
import { floorOf, surfaceOf } from './surface';

const TURN = 2 * Math.PI;

/** A well looked down into: how large its mouth and its far end are, in dots, and where. */
type Well = {
  mouth: number;
  end: number;
  /** The middles of the two, the mouth's first. */
  near: Spot;
  far: Spot;
  /** How much wider than tall it is. */
  stretch: number;
  /** How much slower than the mouth the far end goes by. */
  bend: number;
  tall: number;
};

const wellIn = ({ x, y, wide, tall }: Box, rows: number): Well => {
  const mouth = tall * 0.5;
  return {
    mouth,
    end: mouth * 0.13,
    near: { x: x + wide / 2, y: y + tall * 0.5 },
    far: { x: x + wide / 2, y: y + tall * 0.4 },
    stretch: Math.min(1.42, wide / tall),
    // A long well bent as much as a short one would have its far rows lost.
    bend: rows > 14 ? 1.15 : 1.4,
    tall: rows,
  };
};

/** Where on the wall every dot of `box` looks: how far round, and how far down the board; below zero off the wall. */
function wallOf(
  box: Box,
  well: Well,
): { rounds: Float32Array; downs: Float32Array } {
  const { mouth, end, near, far, stretch, bend, tall } = well;
  const rounds = new Float32Array(box.wide * box.tall);
  const downs = new Float32Array(box.wide * box.tall).fill(-1);
  // The ring of each size has its middle on the way from the far end's to the mouth's.
  const lean = (near.y - far.y) / (mouth - end);
  const base = far.y - lean * end;
  for (let row = 0; row < box.tall; row += 1) {
    for (let column = 0; column < box.wide; column += 1) {
      const dx = (box.x + column + 0.5 - near.x) / stretch;
      const dy = box.y + row + 0.5 - base;
      const root = Math.sqrt(
        dy * dy * lean * lean + (1 - lean * lean) * (dx * dx + dy * dy),
      );
      const reach = (root - dy * lean) / (1 - lean * lean);
      if (reach < end || reach > mouth) continue;
      const at = row * box.wide + column;
      rounds[at] = Math.atan2(dx, dy - lean * reach) / TURN;
      downs[at] = tall * ((reach - end) / (mouth - end)) ** (1 / bend);
    }
  }
  return { rounds, downs };
}

const gazeBy = ({ design, layout }: Kit, well: Well): Gaze => ({
  field: layout.field,
  walls: 1,
  holds: 'upright',
  swell: 1.5,
  isOnce: true,
  isBent: true,
  leaves: null,
  horizonOf: null,
  sightOf: ({ scene, actors }) => {
    const { mouth, end, near, far, stretch, bend, tall } = well;
    const { wide } = design.board;
    const you = playerSpot(scene, actors);
    return (x, y, high) => {
      const share = Math.max(0, Math.min(1, y / tall));
      const wall = end + (mouth - end) * share ** bend;
      const slope = ((mouth - end) * bend * share ** (bend - 1)) / tall;
      const reach = wall * (1 - high * 0.12);
      const angle = ((x - you.x) / wide) * TURN;
      const middle = far.y + ((near.y - far.y) * (wall - end)) / (mouth - end);
      return {
        x: near.x + Math.sin(angle) * reach * stretch,
        y: middle + Math.cos(angle) * reach,
        size: Math.max(4, Math.sqrt(((TURN * wall) / wide) * slope)),
        far: tall - y,
        turn: -angle,
      };
    };
  },
});

export const tunnelGazeOf = (kit: Kit): Gaze =>
  gazeBy(kit, wellIn(kit.layout.field, kit.design.board.tall));

/** Round the inside of a well, whose far end is the top of the board; it turns so that the player is always at its foot. */
export function tunnelOf(kit: Kit): Painter {
  const { design, layout, rolls } = kit;
  const { field } = layout;
  const { wide, tall } = design.board;
  const well = wellIn(field, tall);
  const gaze = gazeBy(kit, well);
  const { rounds, downs } = wallOf(field, well);
  const floor = floorOf(rolls);
  const backdrop = backdropOf(kit, false);
  return (canvas, shown) => {
    const { scene, actors } = shown;
    const surface = surfaceOf(kit, shown, floor);
    const shake = shakeOf(scene.marks);
    const you = playerSpot(scene, actors);
    const own = canvasOf(canvas.wide, canvas.tall);
    fill(own, field, INK.black);
    backdrop(own, field, scene.seconds, 0);
    for (let row = 0; row < field.tall; row += 1) {
      const start = (field.y + row) * own.wide + field.x;
      for (let column = 0; column < field.wide; column += 1) {
        const at = row * field.wide + column;
        const down = downs[at] ?? -1;
        if (down < 0) continue;
        const x = modulo((rounds[at] ?? 0) * wide + you.x, wide);
        const [cellX, cellY] = [
          Math.floor(x),
          Math.min(tall - 1, Math.floor(down)),
        ];
        const ink = surface.isDark(x, down)
          ? INK.black
          : surface.inkAt(
              cellX,
              cellY,
              x - cellX,
              Math.min(0.999, down - cellY),
            );
        if (ink !== 0) own.dots[start + column] = ink;
      }
    }
    const sight = gaze.sightOf(shown);
    layStanding(own, kit, shown, gaze, { sight, surface, depths: null });
    lay(canvas, own, { x: shake.x * 8, y: shake.y * 8 });
  };
}
