/**
 * The places an insect can settle, on a cap or under it, on a flower or in the
 * air, and its seat there as the perch sways; and the fireflies, which circle
 * the same mushrooms and flowers. Which perch an insect takes is `flight`'s.
 */

export {
  type FireflyGround,
  FireflyView,
  type FireflyViewLayout,
  type Glinting,
} from './ui/firefly-view';
export { foldedHead } from './ui/flower-seat';
export { type HostBeds, isSeated, type PerchAt } from './ui/perch-hosts';
export { perchAnchorOf, ScenePerches } from './ui/perches';
