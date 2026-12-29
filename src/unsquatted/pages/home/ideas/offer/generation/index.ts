/**
 * How far a brainstorm has got, from the visitor's yes through the download to
 * the names it brings, and how full the ring round the lightbulb is meanwhile,
 * 0 to 1. The lightbulb itself is `bulb`, the line of names `line`.
 */

export {
  fillAt,
  type HalfSweep,
  halvesOf,
  type RingMove,
  type RingTarget,
} from './lib/ring';
export {
  type IdeasBlock,
  type Loading,
  type Stage,
  useIdeas,
} from './lib/use-ideas';
