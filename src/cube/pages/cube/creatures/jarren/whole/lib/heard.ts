import type { LastingAct } from '../../../scene';
import { lipsAt, standing } from '../../figure';
import { heldAt, jarrensNight } from '../../night';
import { sayingsIn } from '../../talk';
import { talkHeard } from '../../voice';

/** Whatever she is saying, or is about to. */
export const jarrenHeard: LastingAct = (scene) => {
  const { creature, night, stays } = scene;
  const { roundOf } = jarrensNight(creature, night, stays);
  return talkHeard(scene, (stay, setting) => {
    const round = roundOf(stay, setting);
    return {
      says: sayingsIn(round),
      mouthBy: (t) => {
        const { mark, pose } = heldAt(round, t);
        return lipsAt(standing(mark), pose);
      },
    };
  });
};
