/**
 * A player's matchboxes drawn flat on the page: the label, the row a key brings
 * up, the matches left. Which key takes out which box, and how many matches it
 * has, is worked out in `matches`; the whole collection is `inventory`'s; the
 * box in the hands is `player`'s.
 */

export { MatchCount } from './ui/match-count';
export { MatchboxLabel } from './ui/matchbox-label';
export { MatchboxRow, type WithPresses } from './ui/matchbox-row';
