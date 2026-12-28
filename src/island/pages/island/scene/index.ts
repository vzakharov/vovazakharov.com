<<<<<<< HEAD
/**
 * The island running on the page: the eye, the clock, the world's tiles and the
 * look's painter, moved on together every frame, and how fast the frames and
 * the eye go, put into words. What a frame shows is the painter's; the panel
 * that prints the pace is `page`'s.
 */

export { FRAME_WINDOW, frameRateText, paceFields } from './lib/pace';
export { mountIslandScene } from './ui/island-scene';
export type { IslandScene } from './ui/island-scene-api';
=======
export {
  FRAME_WINDOW,
  frameRateText,
  type IslandScene,
  paceFields,
} from './contract';
export { mountIslandScene } from './stage';
>>>>>>> origin/main
