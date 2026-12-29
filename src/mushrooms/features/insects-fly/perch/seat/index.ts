/**
 * An insect's seat as the frame draws it: on a cap as it breathes, on a flower
 * as it sways, or in the air. A tap on the insect passes on to what it sits on.
 * Which perches there are is `sight`'s; the spots in the air are `air`'s.
 */

export { foldedHead } from './ui/flower-seat';
export {
  type HostBeds,
  isSeated,
  type PerchAt,
  restingOn,
} from './ui/perch-hosts';
export { perchAnchorOf, ScenePerches, type TappedThrough } from './ui/perches';
