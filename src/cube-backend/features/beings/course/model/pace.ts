import { RUN_SPEED } from '@/cube/shared/lib/body';

/** How a being goes, in room sides a second; a player walks at 0.28 and runs at 0.7. */
export const PACE = {
  lit: RUN_SPEED,
  /** A little over a walk, so walking off is no escape and running is. */
  hunting: 0.34,
  /** Over twice a run: whoever it goes for is had within the second, whichever way they go. */
  lunging: 1.6,
} as const;

/** The seconds it throws itself about where it was lit before it runs: time for whoever lit it to see it burn. */
export const FLAILING = 4;

/** The seconds it stands under the water, going out: the start whoever followed it has. */
export const DOUSING = 12;

export const LUNGE = {
  /** Room sides from its quarry, with at most one wall's opening between them, at which it goes. */
  from: 0.6,
  /** How much longer than the straight line to its quarry its way may be for it to have it in sight. */
  straight: 1.15,
  /** The seconds a lunge lasts at most: past its reach is only one who went through a portal. */
  lasts: 2.4,
  /** The seconds it stands spent after a lunge that missed. */
  rests: 2,
  /** The seconds it needs to collect itself where its quarry has come upon it in hiding: time to turn and run. */
  startles: 1.2,
} as const;

/**
 * A quarry that stands still is not lunged at: a revenant comes to just short of
 * a lunge and stands there, until the first step they take.
 */
export const STANDS_BY = {
  /** The seconds without a step that make a quarry still: a walk is told of ten times a second. */
  still: 0.5,
  /** Room sides of a step at the least; less is an address rounded, as whoever comes back by one stands. */
  step: 0.004,
  /**
   * Room sides from its quarry where it stands: the first of its own, by its
   * berth, that has them in sight, or the `near`. A run's first step away, a
   * tenth of a second of it, is still in a lunge's reach from any of them.
   */
  far: [0.5, 0.42],
  near: 0.38,
  /** The seconds it stands before it looks round unprompted. */
  stands: 86_400,
} as const;

/** Room sides at the least a quarry has to move for a revenant to aim anew. */
export const STIRRED = 0.03;

/** Room sides between two bodies' middles at which one has hold of the other. */
export const TOUCH = 0.16;

/**
 * Room sides at which one that lunges has a player in the same room. Pages see
 * it a tenth of a second late, so it is still on its way to them there, and
 * the last of the way is the death scene's.
 */
export const SEIZES = 0.34;

/** The seconds it stands over a player it has killed, before it sets out for home. */
export const STANDS_OVER = 6;

/**
 * The revenant's door. A floor past the first dozen is too wide to cross on
 * foot: on the thirtieth, a being that came out anywhere would need fifty
 * years. So a revenant nobody sees leaves a door that brings it to its quarry's
 * floor by the portal nearest its quarry. One that is seen goes where the
 * minute leads, as anyone after it would.
 */
export const REVENANTS_DOOR = {
  /** The rooms of walking left, ten minutes of it, up to which it comes out where the minute has it. */
  honest: 200,
  /** The rooms at least between where it comes out and its quarry: half a minute's notice. */
  least: 10,
} as const;
