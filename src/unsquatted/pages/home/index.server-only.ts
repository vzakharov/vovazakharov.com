/**
 * Parts of the home page without the page: its words, the dice and the names
 * they roll, the names picked for its list, and the lookup that says whether a
 * domain is free.
 */

import 'server-only';

export { COPY, plainByline } from './checker/index.node-safe';
export {
  DICE_FACE,
  DICE_FACES,
  DICE_VIEW_BOX,
  rollName,
} from './page/index.server-only';
export {
  LASTING_PICKS,
  PICKED_DOMAINS,
  variedPicks,
} from './picks/index.server-only';
export { checkDomain } from './verdict/index.node-safe';
