/**
 * What the GPU is handed of the rooms: their faces packed floor by floor, the
 * vertex and the uniforms as shaders read them, the boards' textures. Places
 * are in the eye's frame. Which faces there are is said by `room`, and by
 * `machines` for the arcade; drawing them is `painter`'s.
 */

export { LENS_STAGE } from './lib/lens-stage.shader.generated';
export {
  type FloorRange,
  floorsIn,
  pack,
  type RoomLook,
  type Scenery,
} from './lib/mesh';
export { airAt, signOf } from './lib/palette';
export { VERTEX, VERTEX_LAYOUT } from './lib/vertex';
export {
  type Boards,
  type BoardTextures,
  boardTexturesOn,
  type HungBoards,
  type Texturing,
  type WithBoards,
} from './ui/board-textures';
