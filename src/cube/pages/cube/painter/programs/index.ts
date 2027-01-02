/**
 * What a scene is drawn with: each floor's pipelines, compiled before the floor
 * is drawn, and faces and boards put on the GPU for them. The order of the
 * passes is `frame`'s; the arcade machines' glass is `glasses`'.
 */

export { type BoardsDrawn, createBoardsDrawn } from './ui/boards-drawn';
export { type Drawable, type Drawn, drawnOf, drawRuns } from './ui/drawn';
export {
  createPrograms,
  type Lensed,
  type Prepared,
  type Preparing,
  type Programs,
  SCENE_TARGETS,
  type SourceOf,
} from './ui/programs';
export { beginScene, type Cleared, type Shot } from './ui/scene-pass';
