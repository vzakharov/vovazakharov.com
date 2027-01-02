/**
 * Another player's body as it looks at one instant, with their badge and the
 * match they hold up. The viewer's own hands and match are `features/player`'s;
 * a mannequin set alight is `being`'s.
 */

export type { Firelight } from './model/held-match';
export {
  type Badge,
  BADGE_SHAPE,
  badgeOf,
  matchlightOf,
  playerAt,
  type SomePlayer,
} from './model/player';
