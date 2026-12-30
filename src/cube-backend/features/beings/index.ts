/**
 * The mannequins that players set alight: they run burning to water, hunt
 * whoever lit them, and walk home to stand still again. A mannequin nobody has
 * lit is `happenings`'.
 */

export {
  distance,
  endOf,
  firstOf,
  headingTo,
  type Life,
  lifeSchema,
  roomBefore,
  route,
  sampled,
  sensed,
} from './course';
export { type Beings, beingsOf, type Lit, type WithSettle } from './hunt';
