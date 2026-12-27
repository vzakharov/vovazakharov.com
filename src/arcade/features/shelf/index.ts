/**
 * What this browser remembers of somebody's visits to the arcade, and nobody
 * else sees: the games they played with their best scores, latest first,
 * whether the sound was off, and the machine they last stood at. Scores that
 * others see too go through the keeper in `machine`.
 */

export { bestIn, type Played, shelved } from './model/shelf';
export { shelf } from './model/storage';
