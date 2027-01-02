/**
 * What the GPU is handed of the rooms: their faces and ink packed, the vertex,
 * the uniforms, the boards' textures. Places are in the eye's frame. Which
 * faces there are is said by `room`; drawing them is `painter`'s.
 */

export { cellOf, columnAndRow } from './lib/cell';
export { type Ink, INK_LAYOUT, packInk } from './lib/ink';
export { LENS_STAGE } from './lib/lens-stage.shader.generated';
export {
  type FloorRange,
  floorsIn,
  pack,
  packing,
  type RoomLook,
  type Scenery,
} from './lib/mesh';
export { NEAR_LIGHTS } from './lib/near-lights.shader.generated';
export { airAt, signOf } from './lib/palette';
export { VERTEX, VERTEX_LAYOUT } from './lib/vertex';
export {
  type Boards,
  type BoardTextures,
  boardTexturesOn,
  type HungBoards,
  type Painted,
  type Pictured,
  type Texturing,
  type WithBoards,
} from './ui/board-textures';
