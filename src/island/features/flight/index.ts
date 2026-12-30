/**
 * An island flown together, one player's picture sent live to the rest: the
 * connection, the secret an invite carries, and how well the picture keeps up.
 * The room's address and the picture's size are `flight-protocol`'s.
 */

export { connect } from './api/link';
export {
  type HostStats,
  hostStatsSchema,
  playbackGap,
  videoRates,
} from './model/stats';
export { worldNumberSchema } from './model/world-number';
export { element, takeKey } from './ui/invite';
