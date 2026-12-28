/**
 * What draws the cube's frames with WebGPU: rooms, boards, the arcade machines'
 * glasses, the outside, and the rooms through an open portal. The rooms come to
 * it built by `room` and packed by `mesh`, each floor's shader from `floor`. A
 * floor is prepared before anything on it is uploaded.
 */

export {
  createRenderer,
  doorwayOpening,
  type Drawing,
  FRAME_STAGES,
  type FrameStage,
  type Renderer,
  seenBeyond,
  type Stage,
  type Through,
} from './frame';
export { type Glasses, MARQUEE, type WithGlasses } from './glasses';
