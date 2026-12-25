/** What turns up anywhere, for a part that a theme has nobody to play. */
export const COMMON: readonly string[] = [
  'WALL brick wall',
  'STONE stone wall',
  'BOULDER stone heavy hurts',
  'CRATE crate pushed',
  'DIRT sand soil mass',
  'HOLE mark goal hurts',
  'DOOR door goal',
  'NET web goal laid wall',
  'SHADOW ghost bad copies sneaks',
  'TWIN person copies',
  'REFLECTION person copies bad',
  'STATUE tower bad sneaks',
  'GHOST ghost bad floats hunts',
  'SNAKE worm bad hunts',
  'RAT beast bad shy',
  'SPIDER insect bad hunts sneaks',
  'BUTTERFLY insect shy floats helps',
  'RABBIT beast shy tame',
  'GOOSE/GEESE bird bad marches traffic',
  'SATELLITE robot orbits',
  'CART craft traffic bad',
  'MAGPIE bird shy helps loot',
  'BUBBLE ball brief floats',
  'SPARK star shot brief',
  'PEBBLE ball shot',
  'BOMB ball laid',
  'BAIT fruit laid food',
  'COIN gem loot food',
  'KEY key loot',
  'APPLE fruit food loot',
  'BELL bell rung',
  'FIRE flame hurts grows mass',
  'RUST sand grows hurts mass',
  'RUMOUR cloud grows bad',
  'PUDDLE water hurts grows',
  'BRAMBLE grass grows hurts wall',
  'FOOTPRINT hand trace',
  'STRING web trace link mass',
  'PAINT blob trace grows mass',
  'BRIDGE pipe link',
  'NEST egg ward goal',
  'ORPHAN person ward shy tame',
];

/**
 * What can be done to a thing, and undone, where its theme says nothing of
 * what it might become: to somebody, or to something.
 */
export const DEEDS = {
  somebody: [
    ['TAME', 'SPOOK'],
    ['FREEZE', 'THAW'],
    ['BLESS', 'CURSE'],
    ['WAKE', 'LULL'],
    ['AMUSE', 'DEPRESS'],
    ['CONVINCE', 'CONFUSE'],
  ],
  something: [
    ['PAINT', 'SCRUB'],
    ['GILD', 'TARNISH'],
    ['MEND', 'BREAK'],
    ['OPEN', 'SHUT'],
    ['FREEZE', 'THAW'],
    ['BLESS', 'CURSE'],
    ['POLISH', 'STAIN'],
  ],
} as const;

/** What a piece of a thing is called, where the theme has no name for one. */
export const PIECES = ['HALF', 'BABY', 'SMALL', 'LEFTOVER', 'SPARE'] as const;
