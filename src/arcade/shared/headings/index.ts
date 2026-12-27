/**
 * The ways something can point, 32 to a turn, as whole numbers: 0 is east, and
 * they go clockwise on a screen whose y runs down. Steps and lengths worked out
 * here are the same to the last digit in every browser, as `Math.sin` and
 * `Math.hypot` are not, so a running game takes them from here.
 */

export {
  downOf,
  eastOf,
  headingOf,
  HEADINGS,
  lengthOf,
  turnedTowards,
} from './headings';
