/**
 * The stretches of the cube's frame the GPU times, in the order a frame runs
 * them: the scene pass, the mirrors filled from it, the drowsy eye's resolve,
 * the bloom, which no stamp of its own ends, and the lens.
 */
export const FRAME_STAGES = [
  'scene',
  'mirrors',
  'resolve',
  'glow',
  'lens',
] as const;

export type FrameStage = (typeof FRAME_STAGES)[number];
