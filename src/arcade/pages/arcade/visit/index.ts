/**
 * Somebody's visit to the hall, from coming in to leaving: the walk along the
 * row, what they play, watch or say to a machine, and what the page has to show
 * of it. The machines standing there are `row`'s.
 */

export { STEP, strangenessAt } from './lib/walk';
export {
  type Beside,
  sightStore,
  type WhetherRewired,
  type WithGames,
  type WithNullableTrouble,
} from './model/sight';
export type { Visit, Visited, Visiting, WithVisit } from './model/visit';
export { loadAnew } from './ui/anew';
export { visitTo } from './ui/visit';
