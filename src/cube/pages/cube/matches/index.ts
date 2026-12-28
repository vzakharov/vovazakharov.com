/**
 * The player's matchboxes as the page counts them: which key takes out which,
 * how many matches are left, which box is in hand. With them, what the line
 * under the view and a price tag may say, of pens and paper as well.
 * `matchboxes` and `prompts` draw all this; the match in the hand is
 * `player`'s.
 */

export type {
  Charge,
  Drawable,
  Line,
  MatchesPrompt,
  PuttingAway,
  Refusal,
  Tag,
  Tagged,
  WithLine,
} from './lib/matches-prompt';
export {
  keyed,
  laidOut,
  matchesIn,
  matchesLeft,
  slotKeyAt,
  slotKeyOf,
  SLOTS,
  successorOf,
} from './lib/slots';
export {
  type BoxHooks,
  useMatchboxes,
  type WithBoxes,
  type WithBoxOut,
} from './ui/use-matchboxes';
