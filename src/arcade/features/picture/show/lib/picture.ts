import type { Glass } from '@/arcade/shared/glass';

import { canvasOf } from '../../canvas';
import { CHIPS } from '../../hardware';
import { type Fixed, kitOf } from '../../kit';
import type { Machine } from '../../machine';
import type { Scene } from '../../scene';
import {
  cardOf,
  drawAsks,
  drawFigures,
  drawOver,
  drawScores,
  drawStatus,
  titleOf,
} from '../../screens';
import { shownOf } from '../../staging';
import { painterOf } from '../../views';
import { tubeOf } from './develop';
import { marqueeOf } from './marquee';

/** All a machine shows, whatever it is asked to. */
export type Picture = {
  /** Paints `scene` whole; the same scene is the same glass. */
  paint: (scene: Scene, glass: Glass) => void;
  /** Paints the lit panel over the machine: its name as a sign. Its glass is wide and low, e.g. 320×80. */
  marquee: (glass: Glass) => void;
  /** How many pages the card has: they come by turns, `PAGE_STANDS` seconds each. */
  cardPages: number;
};

export type WithPicture = { picture: Picture };

/** `value` once it is first wanted, and the same from then on. */
function once<T>(value: () => T): () => T {
  let made: { of: T } | null = null;
  return () => {
    made ??= { of: value() };
    return made.of;
  };
}

/**
 * A machine's picture, nothing of which is made before it is asked for: `rolls`
 * are its dice for its look alone, and `fixed` is what they do not decide.
 */
export function pictureOf(machine: Machine, fixed?: Fixed): Picture {
  const drawn = once(() => {
    const kit = kitOf(machine, fixed);
    const { wide, tall } = CHIPS[kit.chip];
    return { kit, canvas: canvasOf(wide, tall), ...tubeOf(kit) };
  });
  const title = once(() => titleOf(drawn().kit));
  const painter = once(() => painterOf(drawn().kit, drawn().beam));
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
          card().draw(canvas, scene.foot, scene.seconds);
          break;
        }
        case 'scores': {
          drawScores(canvas, kit, scene.scores, scene.seconds);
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
  };
}
