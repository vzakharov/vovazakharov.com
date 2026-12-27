/**
 * The messages between a page and the three who work beside it so that no frame
 * waits: the critic who finds and tries games, the painter, and the composer.
 * With them goes the moment a picture is of, by everybody's clock or since the
 * title came up.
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
