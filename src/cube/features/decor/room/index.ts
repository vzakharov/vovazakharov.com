/**
 * One room furnished: what stands and hangs in it, its cabinets and cameras,
 * and the matches or pen left there. The same setting always gives the same
 * room; whether somebody has taken a find since is `ledger`'s to say.
 */

export { type Cabinet, equipped } from './model/cabinets';
export {
  type Cctv,
  cctvEye,
  cctvOver,
  cctvOverPlatform,
  cctvQuads,
  cctvsIn,
  cctvsOverPlatforms,
} from './model/cctv';
export { findIn } from './model/find';
export { frontedIn, furnish } from './model/furnish';
export { sunBlockers } from './model/sun-blockers';
export { lyingIn, penLyingIn, type Welcome, welcomeIn } from './model/welcome';
