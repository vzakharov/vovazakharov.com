/**
 * The messages between a page and the three who work beside it so that no frame
 * waits: the critic, the painter and the composer.
 */

export type { Answer, Ask, Order, Sought } from './model/find-asks';
export { type Moment, msApart, msOf } from './model/moment';
export type {
  PaintAsk,
  Painted,
  Scored,
  Tagged,
  Wanted,
} from './model/paint-asks';
export type {
  Commission,
  Composition,
  SoundAsk,
  Sounded,
} from './model/sound-asks';
