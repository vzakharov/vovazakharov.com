import type { Glass } from '@/arcade/shared/glass';

import { canvasOf } from '../../canvas';
import { CHIPS } from '../../hardware';
import { type Fixed, kitOf } from '../../kit';
import type { Machine } from '../../machine';
import type { Scene } from '../../scene';
import {
  cardOf,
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

/** `value` once it is first wanted, and the same from then on. */
function once<T>(value: () => T): () => T {
  let made: { of: T } | null = null;
  return () => {
    made ??= { of: value() };
    return made.of;
  };
}

/** A machine's picture: `rolls` are its dice for its look alone, and `fixed` is what they do not decide. */
export function pictureOf(machine: Machine, fixed?: Fixed): Picture {
  const kit = kitOf(machine, fixed);
  const { wide, tall } = CHIPS[kit.chip];
  const canvas = canvasOf(wide, tall);
  const { develop, beam } = tubeOf(kit);
  const title = once(() => titleOf(kit));
  const painter = once(() => painterOf(kit, beam));
  const card = once(() => cardOf(kit));
  const marquee = once(() => marqueeOf(kit));
  return {
    paint: (scene, glass) => {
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
