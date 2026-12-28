/**
 * How the clip sits on a page: letterboxed into the viewport, and played to the
 * song, held still or left to a film script as the address asks, which picks
 * the story's vertical cut too. What that cut shows is `story`'s.
 */

export {
  fitFrame,
  type PlayerMode,
  readMode,
  readsStory,
  type StageFit,
} from './lib/stage-fit';
