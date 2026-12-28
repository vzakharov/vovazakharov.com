/**
 * What the player plays and when: the queue, and the radio, which by the clock
 * puts every listener at the same point of the same song. Songs go by their
 * place in the catalogue. What a listener presses is `playback`'s.
 */

export {
  createDecks,
  type DeckListeners,
  type Decks,
  dueNext,
  listen,
  refusal,
} from './model/decks';
export {
  type PlayerControls,
  type WithControls,
} from './model/player-controls';
export {
  currentTrack,
  isQueued,
  placeTracks,
  type Playing,
  seguePositions,
  shouldRestart,
  upcomingTrack,
} from './model/player-state';
export {
  initialRadioPlayerState,
  radioPlayerReducer,
  type RadioPlayerState,
} from './model/radio-state';
export { stationOffset } from './model/station';
export { useMediaSession } from './model/use-media-session';
export { useStation } from './model/use-station';
