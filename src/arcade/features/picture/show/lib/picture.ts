import type { Glass } from '@/arcade/shared/glass';
import { doorsIn } from '@/arcade/entities/game';

import { canvasOf, clamp, type Spot } from '../../canvas';
import { CHIPS } from '../../hardware';
import { type Fixed, kitOf, type Outer, outerOf } from '../../kit';
import type { Machine } from '../../machine';
import type { Scene } from '../../scene';
import {
  cardOf,
  drawAsks,
  drawFigures,
  drawOver,
  drawReminder,
  drawScores,
  drawStatus,
  titleOf,
} from '../../screens';
import { type Playing, shownOf } from '../../staging';
import { gazeOf, painterOf } from '../../views';
import { tubeOf } from './develop';
import { marqueeOf } from './marquee';
import { once } from './once';

/** A part of a glass that has the glass's own shape: where its middle is and how large it is, all in shares of the glass. */
type Part = Spot & { filling: number };

/** All a machine shows, whatever it is asked to. */
export type Picture = {
  /** Paints `scene` whole; the same scene is the same glass. */
  paint: (scene: Scene, glass: Glass) => void;
  /** Paints the lit panel over the machine: its name as a sign. Its glass is wide and low, e.g. 320×80. */
  marquee: (glass: Glass) => void;
  /** How many pages the card has: they come by turns, `PAGE_STANDS` seconds each. */
  cardPages: number;
  /** Where on the glass whatever is at a place of the board is, as `scene` is painted. */
  partAt: (scene: Playing, at: Spot) => Part;
  /** What a game behind a door of this one is inside of, the outermost first. */
  behind: () => readonly Outer[];
};

export type WithPicture = { picture: Picture };

/** The least and the most of a glass that is taken for a door in it. */
const [NARROWEST, BROADEST] = [0.05, 0.4];

/**
 * A machine's picture, nothing of which is made before it is asked for: `rolls`
 * are its dice for its look alone, `fixed` is what they do not decide, and
 * `within` what its game is inside of.
 */
export function pictureOf(
  machine: Machine,
  fixed?: Fixed,
  within: () => readonly Outer[] = () => [],
): Picture {
  const drawn = once(() => {
    const kit = kitOf(machine, fixed, within());
    const { wide, tall } = CHIPS[kit.chip];
    return { kit, canvas: canvasOf(wide, tall), ...tubeOf(kit) };
  });
  const title = once(() => titleOf(drawn().kit));
  const painter = once(() => painterOf(drawn().kit, drawn().beam));
  const gaze = once(() => gazeOf(drawn().kit));
  const card = once(() => cardOf(drawn().kit));
  const marquee = once(() => marqueeOf(drawn().kit));
  return {
    paint: (scene, glass) => {
      const { kit, canvas, develop } = drawn();
      canvas.dots.fill(0);
      switch (scene.show) {
        case 'title': {
          title()(canvas, scene.prompt, scene.seconds);
          break;
        }
        case 'card': {
          card().draw(canvas, scene.foot, scene.seconds, scene.among);
          break;
        }
        case 'scores': {
          drawScores(canvas, kit, scene, scene.seconds);
          break;
        }
        case 'asks': {
          drawAsks(canvas, kit, scene, scene.seconds);
          break;
        }
        case 'game': {
          const shown = shownOf(kit, scene);
          painter()(canvas, shown);
          if (kit.layout.arrangement === 'letters') {
            drawStatus(canvas, kit, shown);
          } else drawFigures(canvas, kit, shown);
          if (scene.over !== null) {
            drawOver(canvas, kit, scene.over, scene.seconds);
          }
          if (scene.reminded !== undefined && scene.reminded !== null) {
            drawReminder(canvas, kit, scene.reminded);
          }
          break;
        }
        default: {
          throw new TypeError(`Not a scene: ${String(scene satisfies never)}`);
        }
      }
      develop(canvas, glass, scene.seconds);
    },
    marquee: (glass) => {
      marquee()(glass);
    },
    get cardPages() {
      return card().pages;
    },
    partAt: (scene, { x, y }) => {
      const { kit, canvas } = drawn();
      const { field } = kit.layout;
      const [door] = doorsIn(kit.design);
      // Where it is too near to be seen, as out of the player's own eyes, it is all there is before them.
      const seen = gaze().sightOf(shownOf(kit, scene))(x, y, 0.4) ?? {
        x: field.x + field.wide / 2,
        y: field.y + field.tall * 0.6,
        across: field.tall / 4,
      };
      const reach = kit.cast[door ?? 0]?.reach ?? 1;
      return {
        x: clamp(seen.x / canvas.wide),
        y: clamp(seen.y / canvas.tall),
        filling: Math.min(
          BROADEST,
          Math.max(NARROWEST, (seen.across * reach) / canvas.tall),
        ),
      };
    },
    behind: () => {
      const { kit } = drawn();
      const door = outerOf(kit, doorsIn(kit.design)[0]);
      return door === null ? within() : [...within(), door];
    },
  };
}
