/**
 * The ways something can point, 32 to a turn, as whole numbers: 0 is east, and
 * they go clockwise with y down. Lengths worked out here are the same to the
 * last digit in every browser, as `Math.sin` is not.
 */

export {
  downOf,
  eastOf,
  headingOf,
  HEADINGS,
  lengthOf,
  turnedTowards,
} from './headings';
