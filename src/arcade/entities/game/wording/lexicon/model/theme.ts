/**
 * What a thing can plausibly be in a game, which is how its name comes to
 * explain the rule it stands in.
 */
export const TRAITS = [
  /** Somebody to be. */
  'hero',
  'bad',
  /** Runs away. */
  'shy',
  /** Goes about its own business and means no harm. */
  'tame',
  'hunts',
  /** Moves when it is not watched, or only as long as you do. */
  'sneaks',
  /** Does as somebody else does. */
  'copies',
  'marches',
  /** Goes along a row and does not stop for you. */
  'traffic',
  'orbits',
  /** Drifts, or goes through walls. */
  'floats',
  /** Does somebody else's work for them. */
  'helps',
  'loot',
  /** Keeps you going. */
  'food',
  /** Wants looking after. */
  'ward',
  /** Somewhere to get a thing to. */
  'goal',
  'wall',
  /** What is dug through. */
  'soil',
  /** Falls, or rolls. */
  'heavy',
  'pushed',
  /** Spreads. */
  'grows',
  /** Does not last. */
  'brief',
  /** Becomes something better if left alone. */
  'ripens',
  'shot',
  /** Put down on purpose. */
  'laid',
  /** Left behind. */
  'trace',
  /** Harms without meaning to. */
  'hurts',
  /** One of a set with an order to it. */
  'rung',
  /** Leads from one thing to another. */
  'link',
  /** A stuff rather than a thing, with no plural. */
  'mass',
  'she',
  'he',
] as const;
export type Trait = (typeof TRAITS)[number];

/** Where a theme is, and what runs low there. */
export type Placed = { at: string; meter: string };

/**
 * A theme as `config/` writes it. A noun is its name, its plural after a slash
 * where that is an odd one, its figure and its traits: `WOLF/WOLVES beast bad
 * hunts`. A change is `LAMP: LIGHT by FIREFLY; PUT OUT by MOTH`, or `EGG to
 * CHICK: …` where what comes of it has a name of its own. A feud is `CAT: EAT:
 * MOUSE, RAT`, and that is the end of the mouse.
 */
export type Told = Placed & {
  nouns: readonly string[];
  changes: readonly string[];
  feuds: readonly string[];
};
