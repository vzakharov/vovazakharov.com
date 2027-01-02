import {
  glowOf,
  handsOf,
  headTipOf,
  type Player,
  swingingOf,
  takenOf,
} from '@/cube/features/player';

import { halfAcrossOf } from '../../../lens';
import type { CubeOptions, WithVisitors } from '../../../scene';
import { stillAsked } from '../../../screen';
import type { WalkAboard } from '../../../trains';
import type { walkSheet } from '../../sheets/index.node-safe';
import type { WalkOutside } from './walk-outside';

/** What a walk's body is made up of, each part its own half of the walk's. */
type Parts = WithVisitors & {
  abroad: WalkOutside;
  train: WalkAboard;
  sheet: ReturnType<typeof walkSheet>;
  /** How many times as wide as high the canvas is. */
  aspect: () => number;
};

type Shown = ReturnType<CubeOptions['onFrame']>;

/** What the scene is given of a body indoors, a frame `dt` seconds on, which the world is told of. */
export function bodyShown({ others, abroad, train, sheet, aspect }: Parts) {
  const still = stillAsked();
  /** All but its hands. */
  const bodyAt = (inside: Player, dt: number) => {
    const { pose, door } = inside;
    others?.move(inside, train.seat());
    const lens = abroad.lensIn(pose, dt);
    const shown = {
      pose,
      ladderGone: abroad.ladderGone(),
      taken: takenOf(inside),
      door: swingingOf(door),
      handLight: glowOf(inside),
      stride: train.stride(),
    };
    return pose.n === 1 ? { ...shown, lens } : shown;
  };
  return {
    bodyAt,
    /** With its hands, what is in them, and how its feet, and what it rides in, have its head. */
    indoorsAt: (inside: Player, dt: number): Shown => {
      const across = halfAcrossOf(aspect());
      const { roll, jolt } = train.shaken();
      return {
        ...bodyAt(inside, dt),
        roll: (still.matches ? 0 : headTipOf(inside)) + roll,
        jolt,
        moving: handsOf(inside, across),
        sheet: sheet.inHands(inside, across),
      };
    },
  };
}
