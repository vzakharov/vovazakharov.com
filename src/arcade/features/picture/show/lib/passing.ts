import { blankGlass, type Glass } from '@/arcade/shared/glass';
import type { WithDoor } from '@/arcade/entities/game';

import { clamp, screenAt } from '../../canvas';
import { wordsOf } from '../../hardware';
import type { WithPlaying } from '../../staging';
import { once } from './once';
import type { WithPicture } from './picture';

/** A board that stands still while somebody passes. */
type Still = WithPicture & WithPlaying;

/** What is seen on a way through a door. */
type Way = WithDoor & { outside: Still; inside: Still };

/** From which share of the way to which what is inside comes to be seen in the door. */
const [DAWNS, CLEAR] = [0.15, 0.62];

/**
 * What a glass shows of a way through a door, `gone` being how far whoever goes
 * is from outside, 0, to inside, 1: it goes at the thing that has the door till
 * that is all there is on it, and the other board is what was in there. Each
 * board is painted once, since both stand still.
 */
export function passing({
  outside,
  inside,
  door,
}: Way): (glass: Glass, gone: number) => void {
  let painted: { outer: Glass; inner: Glass } | null = null;
  const still = ({ picture, scene }: Still, { wide, tall }: Glass): Glass => {
    const glass = blankGlass(wide, tall);
    picture.paint(scene, glass);
    return glass;
  };
  const part = once(() => outside.picture.partAt(outside.scene, door));

  return (glass, gone) => {
    if (painted?.outer.wide !== glass.wide) {
      painted = {
        outer: still(outside, glass),
        inner: still(inside, glass),
      };
    }
    const [outer, inner] = [wordsOf(painted.outer), wordsOf(painted.inner)];
    const words = wordsOf(glass);
    const { wide, tall } = glass;
    const { x, y, filling } = part();
    // Slow at both ends, and by the same share of what is seen at every step.
    const eased = gone * gone * (3 - 2 * gone);
    const seen = filling ** eased;
    /** Which of the glass's own dots, and which of those inside, is seen at each dot along one side, as going from the one to the other has it. */
    const along = (many: number, middle: number) => {
      const from = clamp(middle - filling / 2, 0, 1 - filling);
      const corner = (from / (1 - filling)) * (1 - seen);
      return Array.from({ length: many }, (_, n) => {
        const at = corner + ((n + 0.5) / many) * seen;
        const within = Math.floor(((at - from) / filling) * many);
        return {
          out: Math.min(many - 1, Math.floor(at * many)),
          in: within >= 0 && within < many ? within : -1,
        };
      });
    };
    const columns = along(wide, x);
    const shown = clamp((eased - DAWNS) / (CLEAR - DAWNS));
    for (const [row, down] of along(tall, y).entries()) {
      for (const [column, across] of columns.entries()) {
        const isIn =
          across.in !== -1 &&
          down.in !== -1 &&
          shown > screenAt(column >> 1, row >> 1);
        words[row * wide + column] =
          (isIn
            ? inner[down.in * wide + across.in]
            : outer[down.out * wide + across.out]) ?? 0;
      }
    }
  };
}
