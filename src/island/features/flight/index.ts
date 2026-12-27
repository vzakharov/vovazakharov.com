/**
 * An island flown together, one player's picture sent live to the rest: the
 * connection between them, the secret an invite carries, and the numbers that
 * show whether the picture keeps up. The room's address and the picture's size
 * are `flight-protocol`'s.
 */

export { connect } from './api/link';
export {
  type HostStats,
  hostStats,
  playbackGap,
  videoRates,
} from './model/stats';
export { worldNumber } from './model/world-number';
export { element, takeKey } from './ui/invite';
