/**
 * The bubble at a moment, on a page of its own: how large it has grown, what is
 * written in it, its loudspeaker, and its scraps once it has popped. Where in
 * the cube that page stands is `bubble`'s.
 */

export {
  type Aside,
  type Board,
  BUBBLE_OUTLINE,
  bubbleAt,
  type Corners,
  middleAt,
} from './model/bubble';
export { CARD_WHITE, figureOf, LOUDSPEAKER } from './model/loudspeaker';
export type { Loose, Scrap } from './model/scraps';
export { Loudspeaker } from './ui/loudspeaker';
