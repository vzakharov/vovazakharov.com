import { type Design, isFaller, isToPoint, YOU } from '../../../design';
import { SAYS, type Teller, type Told, WAYS_DOWN } from '../../lines';
import { secondsOf } from '../../reading';

/**
 * What falls besides whoever the stick's line says it of: a tile, or a player
 * whose stick does not fight it.
 */
function fallenIn({ kinds, control }: Design) {
  const loose = kinds.findIndex((kind) => kind.form === 'tile' && kind.falls);
  if (loose !== -1) return loose;
  return isFaller(control) ? null : YOU;
}

/** Where down is, and what becomes of it. */
export function slopesTold({ design, tell }: Teller): Told[] {
  const { control, laws } = design;
  const { pull, turnsEvery } = laws;
  const lines: Told[] = [];
  const K = fallenIn(design);
  const down = WAYS_DOWN[pull];
  if (down !== null && K !== null && control !== 'drop') {
    const { sign, way } = down;
    const after = pull === 'player' ? [YOU] : [];
    const figures = [K, 'falls', sign, ...after] as const;
    // A drift shows by itself; a rock that falls sideways is upon one first.
    const need = K === YOU ? 2 : 6.9;
    lines.push(tell(need, figures, SAYS.falls, { K }, { way }));
  }
  if (turnsEvery > 0) {
    const need = control === 'drop' ? 7.4 : 6.3;
    const patterns = isToPoint(pull) ? SAYS.turnsOver : SAYS.turns;
    const said = { n: secondsOf(turnsEvery) };
    lines.push(tell(need, ['time', 'gives', 'falls'], patterns, {}, said));
  }
  return lines;
}
