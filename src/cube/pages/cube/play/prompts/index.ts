/**
 * What a press does and what it costs: the line under the view, the one about
 * another player's voice, the price tag, and the card of a line that can be
 * pressed. What to say comes from `walk`; where it all hangs is `lines`'.
 */

export { CardLine, type Pressable } from './ui/card-line';
export { Hint, type Hinted } from './ui/hint';
export { Capped, keyed } from './ui/keyed';
export { PriceTag, type TagProps, type WithOnShown } from './ui/matches-line';
export { standOver, VoiceLine } from './ui/voice-line';
