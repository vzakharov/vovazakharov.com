/**
 * The page's line to the world all players share: what the server tells it,
 * what it asks, the connection kept up, and an echo only this page meets. The
 * messages are `backend-protocol`'s; who is signed in is `account`'s.
 */

export { drawingsNow } from './lib/drawings-now';
export { NOBODY_SIGNED_IN } from './lib/nobody';
export { type Run, runAt, type Spent } from './lib/spent';
export { dueIn, type Owing, type Owned, type Told, toldFrom } from './lib/told';
export { withEcho } from './model/echo';
export {
  type Answer,
  openWorld,
  type Seats,
  type WithTold,
  type World,
} from './model/world';
export { type WorldLink } from './model/world-link';
