/**
 * The mirrors in a scene: what the scene pass leaves of each, and the pass that
 * fills them with what is already on the screen, the lamps' light standing in
 * for what is not. How strong and how rough a mirror is, each floor's materials
 * say, in `theme`.
 */

export {
  createReflection,
  MIRROR_FORMATS,
  type Reflection,
} from './ui/reflection';
export { REFLECTION_NUMBERS } from './ui/reflection-numbers';
