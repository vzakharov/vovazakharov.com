import { clamp, fill, modulo, screenAt } from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import type { Sight } from '../model/sight';
import { type Painter, playerSpot } from './actors';
import { backdropOf } from './ground';
import { layRadar } from './radar';
import { shakeOf } from './sparks';
import { layStanding } from './stand';
import { floorOf, surfaceOf } from './surface';

const TURN = 2 * Math.PI;
/** How far what stands on a tower stands out from it, as a share of its girth. */
const OUT = 1.13;

/** Round the outside of a tower that turns under the player, and all of it unrolled in a corner. */
export function towerOf(kit: Kit): Painter {
  const { design, layout, rolls } = kit;
  const { field } = layout;
  const { wide, tall } = design.board;
  const side = field.tall / Math.min(tall + 1.5, 15);
  const reach = Math.min(field.wide * 0.4, (wide * side * 1.4) / TURN);
  const middle = field.x + field.wide / 2;
  const floor = floorOf(rolls);
  const backdrop = backdropOf(kit, true);
  // Rings nearer the eye hang lower.
  const sag = side * 0.5;
  return (canvas, shown) => {
    const { scene, actors } = shown;
    const surface = surfaceOf(kit, shown, floor);
    const you = playerSpot(scene, actors);
    const shake = shakeOf(scene.marks);
    const spare = field.tall - side - tall * side;
    const wanted = field.tall * 0.55 - you.y * side;
    const top =
      field.y +
      side * 0.4 +
      (spare >= 0 ? spare / 2 : clamp(wanted, spare, 0)) +
      shake.y * side;
    backdrop(canvas, field, scene.seconds, you.x / wide);
    const outer = reach * OUT;
    for (
      let column = Math.ceil(middle - outer);
      column < middle + outer;
      column += 1
    ) {
      const aside = column + 0.5 - middle;
      const outSine = aside / outer;
      const outCosine = Math.sqrt(Math.max(0, 1 - outSine * outSine));
      const outX = modulo((Math.asin(outSine) / TURN) * wide + you.x, wide);
      const sine = aside / reach;
      const isOn = Math.abs(sine) < 1;
      const cosine = isOn ? Math.sqrt(1 - sine * sine) : 0;
      const x = isOn
        ? modulo((Math.asin(sine) / TURN) * wide + you.x, wide)
        : 0;
      const light = (isOn ? cosine : outCosine) * 1.5 + 0.08;
      for (let row = field.y; row < field.y + field.tall; row += 1) {
        const at = row * canvas.wide + column;
        const isShaded = screenAt(column, row) > light;
        const outY = (row + 0.5 - top - sag * outCosine) / side;
        const [cellX, cellY] = [Math.floor(outX), Math.floor(outY)];
        const isIn = outY >= 0 && outY < tall;
        if (isIn && surface.talls[cellY * wide + cellX] === 1) {
          const ink = surface.inkAt(cellX, cellY, outX - cellX, outY - cellY);
          const isHidden = isShaded || surface.isDark(outX, outY);
          canvas.dots[at] = isHidden ? INK.black : ink;
          continue;
        }
        if (!isOn) continue;
        const y = (row + 0.5 - top - sag * cosine) / side;
        if (y < 0) continue;
        const down = Math.min(tall - 1, Math.floor(y));
        const own = Math.floor(x);
        const ink = surface.inkAt(own, down, x - own, y - Math.floor(y));
        const isHidden = isShaded || surface.isDark(x, y);
        // What stands is drawn where it stands out, not on the wall behind it.
        const isWall = y >= tall || surface.talls[down * wide + own] === 1;
        canvas.dots[at] = isHidden
          ? INK.black
          : isWall || ink === 0
            ? INK.sky + 3
            : ink;
      }
    }
    const sight: Sight = (x, y, high) => {
      const angle = ((x - you.x) / wide) * TURN;
      const cosine = Math.cos(angle);
      if (cosine < -0.1) return null;
      return {
        x: middle + Math.sin(angle) * reach * (OUT + high * 0.03),
        y: top + (y - high * 0.5) * side + sag * cosine,
        size: side * 1.15,
        far: -cosine,
      };
    };
    layStanding(canvas, kit, shown, {
      sight,
      surface,
      depths: null,
      isSquat: false,
      swell: 1,
      isOnce: true,
    });
    const dots = field.wide / 2 - outer > wide * 2 + 8 ? 2 : 1;
    const map = { x: field.x + 4, y: field.y + 4 };
    fill(canvas, { ...map, wide: 1, tall: 1 }, INK.black);
    layRadar(canvas, kit, shown, map, dots);
  };
}
