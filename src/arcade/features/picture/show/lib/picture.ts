import type { Glass } from '@/arcade/shared/glass';

import { canvasOf } from '../../canvas';
import { type ChipName, CHIPS } from '../../hardware';
import { type Kit, kitOf, type Machine, type View } from '../../kit';
import type { Scene } from '../../scene';
import {
  drawCard,
  drawFigures,
  drawOver,
  drawScores,
  titleOf,
} from '../../screens';
import { aboveOf, nearOf, type Painter, shownOf } from '../../views';
import { developOf } from './develop';
import { marqueeOf } from './marquee';

/** All a machine shows, whatever it is asked to. */
export type Picture = {
  /** Paints `scene` whole; the same scene is the same glass. */
  paint: (scene: Scene, glass: Glass) => void;
  /** Paints the lit panel over the machine: its name as a sign. Its glass is wide and low, e.g. 320×80. */
  marquee: (glass: Glass) => void;
};

const painterOf = (kit: Kit): Painter =>
  kit.view === 'near' ? nearOf(kit) : aboveOf(kit);

/** `value` once it is first wanted, and the same from then on. */
function once<T>(value: () => T): () => T {
  let made: { of: T } | null = null;
  return () => {
    made ??= { of: value() };
    return made.of;
  };
}

/** `machine`'s picture, its hardware and view as `fixed` where that is said. */
export function pictureWith(
  machine: Machine,
  fixed: { chip?: ChipName; view?: View },
): Picture {
  const kit = kitOf(machine, fixed);
  const { wide, tall } = CHIPS[kit.chip];
  const canvas = canvasOf(wide, tall);
  const develop = developOf(kit);
  const title = once(() => titleOf(kit));
  const painter = once(() => painterOf(kit));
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
          drawCard(canvas, kit, scene.kin, scene.seconds);
          break;
        }
        case 'scores': {
          drawScores(canvas, kit, scene.scores, scene.seconds);
          break;
        }
        case 'game': {
          const shown = shownOf(kit, scene);
          painter()(canvas, shown);
          drawFigures(canvas, kit, shown.standing);
          if (scene.over !== null) {
            drawOver(canvas, kit, scene.over, scene.seconds);
          }
          break;
        }
      }
      develop(canvas, glass, scene.seconds);
    },
    marquee: (glass) => {
      marquee()(glass);
    },
  };
}

/** `rolls` are the machine's dice for its look alone. */
export const pictureOf = (machine: Machine): Picture =>
  pictureWith(machine, {});
