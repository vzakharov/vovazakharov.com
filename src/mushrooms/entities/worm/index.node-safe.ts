/**
 * A worm's measurements: how long and thick it is, how long a crawl or a peek
 * takes, and where its body lies meanwhile. Times are in seconds, lengths in
 * the mushroom's size, but for the thinnest it is drawn, in screen pixels.
 */

export {
  crawlDuration,
  pathLength,
  tripDuration,
  WORM_GIRTH,
  WORM_GIRTH_LEAST,
  WORM_LENGTH,
  WORM_OUT,
  WORM_PEEK_DURATION,
  WORM_SEGMENTS,
  wormBody,
  wormPeek,
  wormTrip,
} from './model/worm';
