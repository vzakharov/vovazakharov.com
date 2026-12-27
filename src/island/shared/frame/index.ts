/**
 * A frame of the island's real look, the one drawn without three.js: the stage
 * its layers go on in order, and what each is told of the eye, sun, moon, air
 * and cloud shade. Its metres are about the eye on the planet's axes, so up is
 * `zenith`, not y. Its counterpart in `nature` is `outdoors`.
 */

export { AIR_LIT } from './air-lit.shader.generated';
export {
  FRAME_BLOCK,
  FRAME_BLOCK_BYTES,
  frameFieldAt,
  packFrame,
} from './frame-block';
export { LAMPS } from './lamps.shader.generated';
export type {
  Eyed,
  FrameCounts,
  FrameView,
  Heavens,
  Lamps,
  Layer,
  LayerMaker,
  SkyFill,
  Stage,
  Sunlit,
  SunlitMoment,
} from './layer';
export { pipelinesBy } from './layer';
export { type Lens, NEAR } from './projection';
export { RAY } from './ray.shader.generated';
export { REFLECTION_NUMBERS } from './reflection';
export { SHADE } from './shade.shader.generated';
export { SHADE_FORMAT, SHADE_NUMBERS, shadeRefresh } from './shade-map';
export { type Staged, startStage } from './stage';
