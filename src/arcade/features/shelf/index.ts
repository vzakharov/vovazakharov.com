/**
 * What this browser remembers of somebody's visits to the arcade, and nobody
 * else sees: the games, their best scores, the last machine. Scores that others
 * see too go through the keeper in `machine`.
 */

export { bestIn, type Played, shelved } from './model/shelf';
export { shelf } from './model/storage';
