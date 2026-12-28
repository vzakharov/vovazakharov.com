/**
 * What a running scene promises the page: all that can be asked of it, what it
 * is mounted with, and its pace, which is how long frames take and how fast the
 * eye goes, kept and put into words. The scene that keeps the promise is
 * `stage`'s; what a painter promises the scene is `painter`'s.
 */

export {
  FRAME_WINDOW,
  frameRateText,
  type Pace,
  paced,
  paceFields,
} from './lib/pace';
export type {
  IslandScene,
  MountIslandSceneParams,
} from './ui/island-scene-api';
