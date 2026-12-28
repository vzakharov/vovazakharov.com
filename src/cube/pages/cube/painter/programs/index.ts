/**
 * What a scene is drawn with: each floor's pipelines, compiled before the floor
 * is drawn, the pass they draw in, and faces and boards put on the GPU for
 * them. The order the passes go in is `frame`'s; the pipelines of the arcade
 * machines' glass are `glasses`'.
 */

export { type BoardsDrawn, createBoardsDrawn } from './ui/boards-drawn';
export { type Drawn, drawnOf, drawRuns } from './ui/drawn';
export {
  createPrograms,
  type Lensed,
  type Preparing,
  type Programs,
  SCENE_TARGETS,
  type SourceOf,
} from './ui/programs';
export { beginScene, type Cleared, type Shot } from './ui/scene-pass';
